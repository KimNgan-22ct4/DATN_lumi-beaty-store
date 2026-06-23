import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getBaseUrl } from "@/lib/env";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let orderId: bigint;
  try {
    const body = await req.json();
    orderId = BigInt(body.orderId);
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      grandTotal: true,
      publicToken: true,
      status: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.userId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (order.status !== "pending" && order.status !== "awaiting_payment") {
    return NextResponse.json(
      { error: `Cannot initiate payment for order in status: ${order.status}` },
      { status: 422 },
    );
  }

  if (order.paymentStatus === "paid") {
    return NextResponse.json(
      { error: "This order has already been paid" },
      { status: 422 },
    );
  }

  const baseUrl = getBaseUrl();
  const vnpUrl = process.env.VNPAY_URL;
  const tmnCode = process.env.VNPAY_TMN_CODE;
  const hashSecret = process.env.VNPAY_HASH_SECRET;

  if (!vnpUrl || !tmnCode || !hashSecret) {
    console.error("[vnpay/create] Missing VNPay env vars");
    return NextResponse.json(
      { error: "Payment gateway not configured" },
      { status: 503 },
    );
  }

  const date = new Date();
  const createDate =
    date.getFullYear().toString() +
    String(date.getMonth() + 1).padStart(2, "0") +
    String(date.getDate()).padStart(2, "0") +
    String(date.getHours()).padStart(2, "0") +
    String(date.getMinutes()).padStart(2, "0") +
    String(date.getSeconds()).padStart(2, "0");

  const txnRef = `${Date.now()}`;
  const amount = Number(order.grandTotal);
  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Locale: "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: `Thanh toan don hang ${order.id}`,
    vnp_Amount: String(amount),
    vnp_ReturnUrl: `${baseUrl}/checkout`,
    vnp_IpAddr: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1",
    vnp_CreateDate: createDate,
    vnp_CallbackUrl: `${baseUrl}/api/payment/vnpay/callback`,
  };

  const sortedKeys = Object.keys(params).sort();
  const signData = sortedKeys.map((key) => `${key}=${params[key]}`).join("&");
  const crypto = await import("crypto");
  const secureHash = crypto
    .createHmac("sha512", hashSecret)
    .update(Buffer.from(signData, "utf-8"))
    .digest("hex")
    .toUpperCase();

  const paymentUrl = new URL(vnpUrl);
  sortedKeys.forEach((key) => paymentUrl.searchParams.set(key, params[key]!));
  paymentUrl.searchParams.set("vnp_SecureHash", secureHash);

  try {
    await prisma.orderMeta.upsert({
      where: { orderId_key: { orderId: order.id, key: "vnp_txn_ref" } },
      create: { orderId: order.id, key: "vnp_txn_ref", value: txnRef },
      update: { value: txnRef },
    });
    await prisma.orderMeta.upsert({
      where: { orderId_key: { orderId: order.id, key: "vnp_amount" } },
      create: { orderId: order.id, key: "vnp_amount", value: String(amount) },
      update: { value: String(amount) },
    });
  } catch (err) {
    console.error("[vnpay/create] Failed to store txn metadata", err);
  }

  return NextResponse.json({ paymentUrl: paymentUrl.toString() });
}
