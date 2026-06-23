"use server";

import bcrypt from "bcryptjs";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getBaseUrl } from "@/lib/env";
import { profileSchema, addressSchema } from "@/lib/validation";
import { sendEmail, buildOrderCancelledEmail } from "@/lib/email";
import { formatCurrency } from "@/lib/utils";

export async function updateProfileAction(formData: FormData) {
  const user = await requireUser();

  const parsed = profileSchema.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const { name, phone } = parsed.data;

  await prisma.user.update({
    where: { id: user.id },
    data: { name, phone: phone || null },
  });

  revalidatePath("/account");
  return { ok: true, message: "Cáº­p nháº­t thÃ´ng tin thÃ nh cÃ´ng!" };
}

export async function addAddressAction(formData: FormData) {
  const user = await requireUser();

  const parsed = addressSchema.safeParse({
    firstName: formData.get("firstName") ?? "",
    lastName: formData.get("lastName") ?? "",
    phone: formData.get("phone") ?? "",
    addressLine1: formData.get("addressLine1") ?? "",
    addressLine2: formData.get("addressLine2") ?? "",
    city: formData.get("city") ?? "",
    state: formData.get("state") ?? "",
    postalCode: formData.get("postalCode") ?? "",
    label: formData.get("label") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const addr = parsed.data;
  const isDefault = !(await prisma.address.findFirst({ where: { userId: user.id } }));

  await prisma.address.create({
    data: {
      userId: user.id,
      firstName: addr.firstName,
      lastName: addr.lastName || null,
      phone: addr.phone || null,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || null,
      city: addr.city,
      state: addr.state || null,
      postalCode: addr.postalCode || null,
      countryCode: "VN",
      isDefault,
      label: addr.label || "Äá»‹a chá»‰ má»›i",
      type: "shipping",
    },
  });

  revalidatePath("/account");
  return { ok: true, message: "Äá»‹a chá»‰ Ä‘Ã£ Ä‘Æ°á»£c lÆ°u!" };
}

export type AccountActionResult =
  | { ok: true; message?: string }
  | { ok: false; message: string };

export async function deleteAddressAction(addressId: bigint): Promise<AccountActionResult> {
  const user = await requireUser();
  try {
    await prisma.address.deleteMany({ where: { id: addressId, userId: user.id } });
  } catch {
    return { ok: false, message: "KhÃ´ng thá»ƒ xÃ³a Ä‘á»‹a chá»‰." };
  }
  revalidatePath("/account");
  return { ok: true, message: "Äá»‹a chá»‰ Ä‘Ã£ Ä‘Æ°á»£c xÃ³a." };
}

export async function setDefaultAddressAction(addressId: bigint): Promise<AccountActionResult> {
  const user = await requireUser();
  try {
    await prisma.$transaction([
      prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      }),
      prisma.address.update({
        where: { id: addressId, userId: user.id },
        data: { isDefault: true },
      }),
    ]);
  } catch {
    return { ok: false, message: "KhÃ´ng thá»ƒ cáº­p nháº­t Ä‘á»‹a chá»‰ máº·c Ä‘á»‹nh." };
  }
  revalidatePath("/account");
  return { ok: true, message: "Äá»‹a chá»‰ máº·c Ä‘á»‹nh Ä‘Ã£ Ä‘Æ°á»£c cáº­p nháº­t." };
}

export async function cancelOrderAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AccountActionResult> {
  const user = await requireUser();
  const orderIdRaw = String(formData.get("orderId") ?? "");

  if (!orderIdRaw) return { ok: false, message: "ID Ä‘Æ¡n hÃ ng khÃ´ng há»£p lá»‡." };

  const orderId = BigInt(orderIdRaw);

  // Returns: "OK" | "NOT_FOUND" | "STATUS_CONFLICT" | Error string
  // Also returns order data needed for email
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, userId: user.id },
      select: { id: true, orderNumber: true, status: true, paymentMethod: true, paymentMethodLabel: true, grandTotal: true, customerEmail: true, shippingAddress: true },
    });

    if (!order) return { type: "NOT_FOUND" };
    if (order.status.toLowerCase() !== "pending") return { type: "STATUS_CONFLICT" };

    const orderItems = await tx.orderItem.findMany({
      where: { orderId: order.id },
      select: { productVariantId: true, quantity: true },
    });

    for (const item of orderItems) {
      if (!item.productVariantId) continue;
      await tx.$executeRaw`
        UPDATE product_variants
        SET stock_quantity = stock_quantity + ${item.quantity}
        WHERE id = ${item.productVariantId}
          AND stock_quantity IS NOT NULL
      `;
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "cancelled",
        fulfillmentStatus: "cancelled",
      },
    });

    return { type: "OK", order };
  });

  if (result.type !== "OK" || !result.order) {
    if (result.type === "NOT_FOUND") return { ok: false, message: "KhÃ´ng tÃ¬m tháº¥y Ä‘Æ¡n hÃ ng." };
    if (result.type === "STATUS_CONFLICT") return { ok: false, message: "Chá»‰ Ä‘Æ¡n hÃ ng á»Ÿ tráº¡ng thÃ¡i 'Chá» xá»­ lÃ½' má»›i cÃ³ thá»ƒ há»§y." };
    return { ok: false, message: "Lá»—i khÃ´ng xÃ¡c Ä‘á»‹nh." };
  }

  const cancelledOrder = result.order;
  revalidatePath("/account");
  revalidatePath("/account/orders/[id]", "page");

  // Send cancellation email (fire-and-forget)
  if (cancelledOrder.customerEmail) {
    const addr = cancelledOrder.shippingAddress as Record<string, string> | null;
    const customerName = addr ? [addr.firstName, addr.lastName].filter(Boolean).join(" ") : cancelledOrder.customerEmail;
    sendEmail({
      to: cancelledOrder.customerEmail,
      subject: `Lumi Beauty â€” ÄÆ¡n hÃ ng #${cancelledOrder.orderNumber} Ä‘Ã£ bá»‹ há»§y`,
      ...buildOrderCancelledEmail({
        orderNumber: cancelledOrder.orderNumber,
        name: customerName,
        email: cancelledOrder.customerEmail,
        status: "cancelled",
        paymentMethodLabel: cancelledOrder.paymentMethodLabel ?? cancelledOrder.paymentMethod ?? "",
        subTotal: "",
        discountTotal: "",
        shippingTotal: "",
        grandTotal: formatCurrency(cancelledOrder.grandTotal),
        address: addr ? [addr.addressLine1, addr.addressLine2, addr.city, addr.state].filter(Boolean).join(", ") : "",
        items: [],
        accountUrl: `${getBaseUrl()}/account/orders/${cancelledOrder.id}`,
      }),
    }).catch((err) => console.error("[cancelOrderAction] Email error:", err));
  }

  return { ok: true, message: "Ä Æ¡n hÃ ng Ä‘Ã£ Ä‘Æ°á»£c há»§y." };
}

export async function updatePasswordAction(formData: FormData) {
  const user = await requireUser();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { ok: false, message: "Vui lòng điền đầy đủ tất cả các trường." };
  }

  if (newPassword.length < 6) {
    return { ok: false, message: "Mật khẩu mới phải từ 6 ký tự trở lên." };
  }

  if (newPassword !== confirmPassword) {
    return { ok: false, message: "Mật khẩu xác nhận không khớp." };
  }

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) {
    return { ok: false, message: "Mật khẩu hiện tại không chính xác." };
  }

  const hashed = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  return { ok: true, message: "Thay đổi mật khẩu thành công!" };
}
