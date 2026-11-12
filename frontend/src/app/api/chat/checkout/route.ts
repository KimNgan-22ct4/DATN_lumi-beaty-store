import { NextResponse } from "next/server";
import { confirmOrder, prepareOrder, startCheckout } from "@/lib/chat-checkout";

// Thanh toán trong khung chat.
// body: { action: "start" } | { action: "prepare", info, paymentMethod } | { action: "confirm", info, paymentMethod, token }
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  try {
    switch (body.action) {
      case "start":
        return NextResponse.json({ ok: true, data: await startCheckout() });
      case "prepare":
        return NextResponse.json(await prepareOrder(body.info, body.paymentMethod));
      case "confirm":
        return NextResponse.json(await confirmOrder(body.info, body.paymentMethod, body.token));
      default:
        return NextResponse.json({ ok: false, message: "Thao tác không hợp lệ." }, { status: 400 });
    }
  } catch (err) {
    console.error("[api/chat/checkout]", err);
    return NextResponse.json({ ok: false, message: "Có lỗi khi xử lý đơn hàng, vui lòng thử lại." }, { status: 500 });
  }
}
