"use server";

import { placeOrder, type PlaceOrderResult } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { orderTransferQr } from "@/lib/vietqr";

// File "use server" chỉ được export hàm async: không re-export kiểu ở đây (Turbopack coi đó là action và báo
// "PlaceOrderResult is not defined"). Cần kiểu thì import từ "@/lib/orders".
type TransferQr = {
  dataUrl: string;
  content: string;
  amount: number;
  bankName: string;
  accountNo: string;
  accountName: string;
};

export async function placeOrderAction(
  _prevState: unknown,
  formData: FormData,
): Promise<PlaceOrderResult & { transferQr?: TransferQr }> {
  const fields = ["firstName", "lastName", "phone", "email", "addressLine1", "addressLine2", "city", "state", "customerNote"];
  const rawInfo = Object.fromEntries(fields.map((k) => [k, formData.get(k) ?? ""]));
  const method = String(formData.get("paymentMethod") ?? "cod");
  const result = await placeOrder(rawInfo, method);
  if (!result.ok || method !== "bank") return result;

  // Đơn chuyển khoản: tạo mã VietQR riêng cho đơn, số tiền lấy từ đơn vừa lưu (không tin số tiền phía trình duyệt)
  const order = await prisma.order.findUnique({ where: { id: result.orderId }, select: { grandTotal: true } });
  if (!order) return result;
  const qr = await orderTransferQr(Number(order.grandTotal), result.orderNumber);
  return {
    ...result,
    transferQr: {
      dataUrl: qr.dataUrl,
      content: qr.content,
      amount: qr.amount,
      bankName: qr.bankName,
      accountNo: qr.accountNo,
      accountName: qr.accountName,
    },
  };
}
