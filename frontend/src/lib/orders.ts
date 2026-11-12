// Lõi đặt hàng dùng chung cho trang thanh toán (/checkout) và thanh toán trong khung chat.
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getCartData } from "@/lib/store";
import { checkCartStock } from "@/lib/commerce";
import { getBaseUrl } from "@/lib/env";
import { contactInfoSchema } from "@/lib/validation";
import { sendEmail, buildOrderConfirmationEmail } from "@/lib/email";
import { formatCurrency } from "@/lib/utils";

export type PlaceOrderResult =
  | { ok: true; orderId: bigint; orderNumber: string }
  | { ok: false; message: string };

export const FREE_SHIPPING_THRESHOLD = 500_000n;
export const STANDARD_SHIPPING_FEE = 50_000n;

/** Phí vận chuyển: chuyển khoản hoặc đơn từ 500k -> miễn phí, còn lại 50.000đ */
export function shippingFee(subTotal: bigint, paymentMethod: string): bigint {
  if (paymentMethod === "bank" || subTotal >= FREE_SHIPPING_THRESHOLD) return 0n;
  return STANDARD_SHIPPING_FEE;
}

export function paymentMethodLabelOf(paymentMethod: string) {
  return paymentMethod === "bank" ? "Chuyển khoản ngân hàng" : "Thanh toán khi nhận hàng (COD)";
}

/**
 * Tạo đơn từ giỏ hàng hiện tại của khách (đang đăng nhập hoặc khách vãng lai).
 * rawInfo: thông tin giao hàng (kiểm tra bằng contactInfoSchema). paymentMethod: "cod" | "bank".
 */
export async function placeOrder(rawInfo: Record<string, unknown>, paymentMethodRaw: string): Promise<PlaceOrderResult> {
  const user = await getCurrentUser();
  const cart = await getCartData();

  if (!cart || cart.items.length === 0) {
    return { ok: false, message: "Giỏ hàng trống." };
  }

  const parsed = contactInfoSchema.safeParse(rawInfo);

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Thông tin thanh toán không hợp lệ." };
  }

  const info = parsed.data;
  const paymentMethod = String(paymentMethodRaw || "cod");
  // Chỉ còn 2 phương thức: COD và chuyển khoản ngân hàng (đã gỡ VNPay)
  if (paymentMethod !== "cod" && paymentMethod !== "bank") {
    return { ok: false, message: "Phương thức thanh toán không hợp lệ." };
  }
  const isBank = paymentMethod === "bank";

  const subTotal = BigInt(cart.subTotal);
  const discountTotal = BigInt(cart.discountTotal);
  const freeShipping = subTotal >= FREE_SHIPPING_THRESHOLD;
  const shippingTotal = shippingFee(subTotal, paymentMethod);
  const grandTotal = subTotal - discountTotal + shippingTotal;
  // Cả COD lẫn chuyển khoản đều "chờ thanh toán" lúc đặt; shop đối soát xong mới chuyển "paid"
  // (trước đây chuyển khoản bị ghi "paid" ngay dù chưa nhận được tiền)
  const paymentStatus = "pending";
  const paymentMethodLabel = paymentMethodLabelOf(paymentMethod);
  const shippingMethodLabel = isBank || freeShipping ? "Miễn phí vận chuyển" : "Giao hàng tiêu chuẩn";

  const stockCheck = await checkCartStock(cart.id);
  if (!stockCheck.ok) return { ok: false, message: stockCheck.message };

  const shippingAddress = {
    firstName: info.firstName,
    lastName: info.lastName,
    phone: info.phone,
    email: info.email,
    addressLine1: info.addressLine1,
    addressLine2: info.addressLine2,
    city: info.city,
    state: info.state || undefined,
    countryCode: "VN",
  };

  const today = new Date();
  const datePrefix = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  const counterKey = `seq_${datePrefix}`;

  const order = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO settings ("group", key, value, is_public)
      VALUES (${"order_sequence"}, ${counterKey}, ${"1"}, false)
      ON CONFLICT ("group", key)
      DO UPDATE SET value = (CAST(settings.value AS BIGINT) + 1)::TEXT
    `;

    const counterRow = await tx.setting.findUnique({
      where: { groupName_key: { groupName: "order_sequence", key: counterKey } },
      select: { value: true },
    });
    const nextSeq = counterRow?.value ? parseInt(counterRow.value, 10) : 1;
    const orderNumber = `LB${datePrefix}-${String(nextSeq).padStart(6, "0")}`;

    const newOrder = await tx.order.create({
      data: {
        userId: user ? user.id : null,
        orderNumber,
        publicToken: crypto.randomUUID(),
        status: "pending",
        paymentStatus,
        fulfillmentStatus: "unfulfilled",
        customerEmail: info.email,
        customerPhone: info.phone,
        customerNote: info.customerNote || null,
        paymentMethod,
        paymentMethodLabel,
        shippingMethod: "standard",
        shippingMethodLabel,
        itemCount: cart.items.reduce((sum, item) => sum + item.quantity, 0),
        subTotal: subTotal,
        discountTotal: discountTotal,
        taxTotal: 0n,
        shippingTotal,
        grandTotal,
        couponCode: cart.couponCode ?? null,
        billingAddress: shippingAddress,
        shippingAddress,
        placedAt: new Date(),
        items: {
          create: cart.items.map((item) => ({
            productId: item.productId ? BigInt(item.productId) : null,
            productVariantId: item.productVariantId ? BigInt(item.productVariantId) : null,
            productName: item.productName,
            variantName: item.variantName ?? null,
            sku: item.sku ?? null,
            quantity: item.quantity,
            unitPrice: BigInt(item.unitPrice),
            lineTotal: BigInt(item.lineTotal),
          })),
        },
      },
    });

    for (const item of cart.items) {
      if (!item.productVariantId) continue;
      await tx.$executeRaw`
        UPDATE product_variants
        SET stock_quantity = GREATEST(stock_quantity - ${item.quantity}, 0)
        WHERE id = ${item.productVariantId}
          AND stock_quantity IS NOT NULL
      `;
    }

    if (cart.couponCode) {
      const coupon = await tx.coupon.findUnique({
        where: { code: cart.couponCode },
        select: { id: true },
      });
      if (coupon) {
        await tx.couponUsage.create({
          data: {
            couponId: coupon.id,
            userId: user ? user.id : null,
            orderId: newOrder.id,
          },
        });
      }
    }

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({
      where: { id: cart.id },
      data: {
        status: "converted",
        subTotal: 0n,
        discountTotal: 0n,
        grandTotal: 0n,
        couponCode: null,
        convertedAt: new Date(),
      },
    });

    return newOrder;
  });

  revalidatePath("/cart");
  revalidatePath("/account");

  const baseUrl = getBaseUrl();
  const orderWithItems = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: true },
  });
  if (orderWithItems?.customerEmail) {
    const items = orderWithItems.items.map((item) => ({
      name: item.productName,
      variant: item.variantName ?? undefined,
      qty: item.quantity,
      price: formatCurrency(item.lineTotal),
    }));
    const addr = orderWithItems.shippingAddress as Record<string, string> | null;
    const address = addr
      ? [addr.addressLine1, addr.addressLine2, addr.city, addr.state].filter(Boolean).join(", ")
      : "";
    const customerName = addr ? [addr.firstName, addr.lastName].filter(Boolean).join(" ") : orderWithItems.customerEmail;
    sendEmail({
      to: orderWithItems.customerEmail,
      subject: `Lumi Beauty - Đơn hàng #${order.orderNumber} đã được tiếp nhận`,
      ...buildOrderConfirmationEmail({
        orderNumber: orderWithItems.orderNumber,
        name: customerName,
        email: orderWithItems.customerEmail,
        status: orderWithItems.status,
        paymentMethodLabel: orderWithItems.paymentMethodLabel ?? orderWithItems.paymentMethod ?? "",
        subTotal: formatCurrency(orderWithItems.subTotal),
        discountTotal: formatCurrency(orderWithItems.discountTotal),
        shippingTotal: formatCurrency(orderWithItems.shippingTotal),
        grandTotal: formatCurrency(orderWithItems.grandTotal),
        address,
        items,
        accountUrl: user ? `${baseUrl}/account/orders/${order.id}` : undefined,
      }),
    }).catch((err) => console.error("[placeOrderAction] Failed to send confirmation email:", err));
  }

  return {
    ok: true,
    orderId: order.id,
    orderNumber: order.orderNumber,
  };
}
