import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBaseUrl } from "@/lib/env";
import { sendEmail, buildOrderConfirmationEmail } from "@/lib/email";
import { formatCurrency } from "@/lib/utils";

/**
 * GET /api/payment/vnpay/callback
 *
 * VNPay calls this URL after the payment attempt completes (both success and failure).
 * This endpoint handles the user-facing return redirect.
 *
 * Security: HMAC-SHA512 signature verification.
 * Idempotency: if order is no longer in "awaiting_payment" state, this is a retry
 * and is safely ignored (redirects without re-processing).
 *
 * VNPay response codes:
 *   00 = Success
 *   Other = failure (see VNPay documentation)
 */
export async function GET(req: NextRequest) {
  const baseUrl = getBaseUrl();

  const vnp_TxnRef = req.nextUrl.searchParams.get("vnp_TxnRef");
  const vnp_ResponseCode = req.nextUrl.searchParams.get("vnp_ResponseCode");
  const vnp_TransactionStatus = req.nextUrl.searchParams.get("vnp_TransactionStatus");
  const vnp_SecureHash = req.nextUrl.searchParams.get("vnp_SecureHash");

  // 1. Verify HMAC-SHA512
  const hashSecret = process.env.VNPAY_HASH_SECRET;
  if (!hashSecret) {
    console.error("[vnpay/callback] VNPAY_HASH_SECRET not set");
    return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
  }

  const allParams: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    if (key !== "vnp_SecureHash") {
      allParams[key] = value;
    }
  });

  const sortedKeys = Object.keys(allParams).sort();
  const signData = sortedKeys.map((k) => `${k}=${allParams[k]}`).join("&");

  const crypto = await import("crypto");
  const hmac = crypto.createHmac("sha512", hashSecret);
  hmac.update(Buffer.from(signData, "utf-8"));
  const expectedHash = hmac.digest("hex").toUpperCase();

  if (vnp_SecureHash !== expectedHash) {
    console.error("[vnpay/callback] HMAC mismatch");
    return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
  }

  if (!vnp_TxnRef) {
    return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
  }

  // 2. Resolve orderId from txnRef
  const orderMeta = await prisma.orderMeta.findFirst({
    where: { key: "vnp_txn_ref", value: vnp_TxnRef },
    select: { orderId: true },
  });

  if (!orderMeta) {
    console.error("[vnpay/callback] Order not found for txnRef:", vnp_TxnRef);
    return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
  }

  const orderId = orderMeta.orderId;

  // 3. Fetch current order state
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      customerEmail: true,
      orderNumber: true,
      paymentMethod: true,
      paymentMethodLabel: true,
      subTotal: true,
      discountTotal: true,
      shippingTotal: true,
      grandTotal: true,
      shippingAddress: true,
      items: { select: { productName: true, variantName: true, quantity: true, lineTotal: true } },
    },
  });

  if (!order) {
    return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
  }

  // 4. Idempotency guard
  if (order.status !== "awaiting_payment") {
    const redirectStatus = order.paymentStatus === "paid" ? "success" : "failed";
    return NextResponse.redirect(`${baseUrl}/checkout?payment=${redirectStatus}`);
  }

  const isSuccess = vnp_ResponseCode === "00" && vnp_TransactionStatus === "00";

  // 5. Process payment result
  if (isSuccess) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: "pending",
            paymentStatus: "paid",
            paidAt: new Date(),
          },
        });

        const items = await tx.orderItem.findMany({
          where: { orderId },
          select: { productVariantId: true, quantity: true },
        });

        for (const item of items) {
          if (!item.productVariantId) continue;
          await tx.$executeRaw`
            UPDATE product_variants
            SET stock_quantity = GREATEST(stock_quantity - ${item.quantity}, 0)
            WHERE id = ${item.productVariantId}
              AND stock_quantity IS NOT NULL
          `;
        }
      });
    } catch (err) {
      console.error("[vnpay/callback] Failed to process successful payment", err);
      return NextResponse.redirect(`${baseUrl}/checkout?payment=error`);
    }

    // 6. Send confirmation email (fire-and-forget)
    if (order.customerEmail) {
      const addr = order.shippingAddress as Record<string, string> | null;
      const shippingAddress = addr
        ? [addr.addressLine1, addr.addressLine2, addr.city, addr.state].filter(Boolean).join(", ")
        : "";
      const customerName = addr
        ? [addr.firstName, addr.lastName].filter(Boolean).join(" ")
        : order.customerEmail;
      const emailItems = order.items.map((item) => ({
        name: item.productName,
        variant: item.variantName ?? undefined,
        qty: item.quantity,
        price: formatCurrency(item.lineTotal),
      }));

      sendEmail({
        to: order.customerEmail,
        subject: `Lumi Beauty â€” Thanh toÃ¡n thÃ nh cÃ´ng! ÄÆ¡n hÃ ng #${order.orderNumber}`,
        ...buildOrderConfirmationEmail({
          orderNumber: order.orderNumber,
          name: customerName,
          email: order.customerEmail,
          status: "pending",
          paymentMethodLabel: order.paymentMethodLabel ?? order.paymentMethod ?? "",
          subTotal: formatCurrency(order.subTotal),
          discountTotal: formatCurrency(order.discountTotal),
          shippingTotal: formatCurrency(order.shippingTotal),
          grandTotal: formatCurrency(order.grandTotal),
          address: shippingAddress,
          items: emailItems,
          accountUrl: `${baseUrl}/account/orders/${orderId}`,
        }),
      }).catch((err) => console.error("[vnpay/callback] Email error:", err));
    }

    return NextResponse.redirect(`${baseUrl}/checkout?payment=success&orderId=${orderId}`);
  } else {
    // Payment failed
    await prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus: "failed" },
    });

    return NextResponse.redirect(
      `${baseUrl}/checkout?payment=failed&code=${vnp_ResponseCode ?? "unknown"}&orderId=${orderId}`,
    );
  }
}

