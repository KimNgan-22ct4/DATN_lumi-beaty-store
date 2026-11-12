import { NextResponse } from "next/server";
import {
  addToChatCart,
  getChatCart,
  removeChatCartItem,
  updateChatCartItem,
  type ChatCartResult,
} from "@/lib/chat-cart";

// Thao tác giỏ hàng từ các nút trong khung chat (thẻ sản phẩm, giỏ hàng mini).
// body: { action: "view" } | { action: "add", productId, variantId?, quantity? }
//     | { action: "update", itemId, quantity } | { action: "remove", itemId }
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  try {
    let result: ChatCartResult;
    switch (body.action) {
      case "view":
        result = { ok: true, message: "", cart: await getChatCart() };
        break;
      case "add":
        result = await addToChatCart(
          String(body.productId ?? ""),
          body.variantId ? String(body.variantId) : null,
          Number(body.quantity ?? 1)
        );
        break;
      case "update":
        result = await updateChatCartItem(String(body.itemId ?? ""), Number(body.quantity ?? 1));
        break;
      case "remove":
        result = await removeChatCartItem(String(body.itemId ?? ""));
        break;
      default:
        return NextResponse.json({ ok: false, message: "Thao tác không hợp lệ." }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/chat/cart]", err);
    return NextResponse.json({ ok: false, message: "Có lỗi khi cập nhật giỏ hàng, vui lòng thử lại." }, { status: 500 });
  }
}
