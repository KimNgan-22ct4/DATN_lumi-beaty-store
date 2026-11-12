import { NextResponse } from "next/server";
import { saveCustomerChatSession } from "@/lib/customer-chat";
import { addToChatCart, getChatCart, removeChatCartItem } from "@/lib/chat-cart";
import { detectCartIntent, matchCartItem, normalizeVi, pickOrderedProduct } from "@/lib/chat-intent";

export type ChatStep =
  | "greeting" | "product_type" | "skin_type" | "concern" | "makeup_type" | "budget" | "result" | "free"
  | "image_received" | "image_question"
  | "fragrance_init" | "fragrance_style" | "fragrance_already_referenced" | "skincare_init" | "makeup_init" | "hair_type"
  | "product_consultation";

export type ChatState = {
  step: ChatStep;
  skinType?: string;
  concern?: string;
  budget?: string;
  hasImage?: boolean;
  productHint?: string;
  consultedProductId?: string;
};

export type ProductResult = {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  category: string;
  image?: string;
  discount?: number;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:5000";

const CART_OPTIONS = ["🛒 Xem giỏ hàng", "💳 Thanh toán", "✨ Tư vấn thêm"];

/**
 * Câu mua hàng ("lấy cái thứ 2", "xem giỏ", "bỏ cái serum") xử lý ngay tại đây bằng luật + giỏ hàng thật,
 * không qua AI. Trả null nếu không phải câu mua hàng -> chuyển cho chatbot AI ở backend.
 */
async function handleCartMessage(message: string, history: Parameters<typeof detectCartIntent>[1], state: ChatState) {
  const intent = detectCartIntent(message, history);
  if (!intent) return null;

  if (intent.type === "view") {
    const cart = await getChatCart();
    return {
      reply: cart.items.length ? `Giỏ hàng của bạn có ${cart.itemCount} sản phẩm:` : "Giỏ hàng của bạn đang trống. Bạn muốn mình gợi ý sản phẩm nào không? 🌸",
      cart: cart.items.length ? cart : undefined,
      options: cart.items.length ? ["💳 Thanh toán", "✨ Tư vấn thêm"] : ["✨ Tư vấn sản phẩm", "🧴 Kem chống nắng", "💧 Serum"],
      state,
    };
  }

  if (intent.type === "ask_which") {
    return {
      reply: "Bạn muốn lấy sản phẩm nào ạ? Bấm **🛒 Thêm** trên thẻ sản phẩm phía trên, hoặc nhắn \"lấy cái thứ 1\", \"lấy cái thứ 2\"... nhé.",
      options: ["Lấy cái thứ 1", "Lấy cái thứ 2"],
      state,
    };
  }

  if (intent.type === "remove") {
    const cart = await getChatCart();
    const item = matchCartItem(intent.query, cart.items);
    if (!item) {
      if (!cart.items.length || !/\b(gio|khoi)\b/.test(normalizeVi(message))) return null;
      return { reply: "Bạn muốn bỏ sản phẩm nào? Bấm 🗑 trên sản phẩm trong giỏ bên dưới nhé.", cart, state };
    }
    const r = await removeChatCartItem(item.id);
    return { reply: r.message, cart: r.cart, options: CART_OPTIONS, state };
  }

  const r = await addToChatCart(intent.productId, null, intent.quantity);
  if (!r.ok && "variantChoice" in r && r.variantChoice) {
    return { reply: r.message, variantChoice: r.variantChoice, state };
  }
  return {
    reply: r.ok ? `${r.message}\nBạn muốn thanh toán luôn hay xem thêm sản phẩm khác?` : r.message,
    cart: r.cart,
    options: r.ok ? CART_OPTIONS : ["🛒 Xem giỏ hàng", "✨ Tư vấn thêm"],
    state: { ...state, step: "free" as ChatStep },
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // "💳 Thanh toán", "đặt hàng", "chốt đơn" -> mở form thanh toán ngay trong chat (khung chat gọi /api/chat/checkout).
    // Câu hỏi về cách thanh toán / chính sách ("thanh toán bằng gì", "đặt hàng thế nào") vẫn để AI trả lời.
    let data: Record<string, unknown> | null = null;
    const norm = normalizeVi(String(body.message ?? ""));
    // Chỉ khi câu CHỈ là lệnh thanh toán ("thanh toán", "đặt hàng luôn", "mình muốn chốt đơn nhé");
    // có tên sản phẩm ("đặt hàng sữa rửa mặt X") thì để luồng bên dưới thêm sản phẩm đó trước
    if (/^(?:(?:minh|toi|em|cho minh|cho toi|cho em)\s+)?(?:muon\s+)?(?:thanh toan|dat hang|chot don|dat luon|checkout|mua luon)(?:\s+(?:luon|ngay|nhe|nha|di|thoi|giup|giup minh|giup toi|giup em|voi))*$/.test(norm)) {
      const cart = await getChatCart();
      data = cart.items.length
        ? { reply: "Mình tổng hợp đơn hàng cho bạn nhé:", startCheckout: true, state: body.state }
        : { reply: "Giỏ hàng của bạn đang trống. Bạn muốn mình gợi ý sản phẩm nào không? 🌸", options: ["✨ Tư vấn sản phẩm", "🧴 Kem chống nắng"], state: body.state };
    }
    if (!data) {
      data = await handleCartMessage(String(body.message ?? ""), Array.isArray(body.history) ? body.history : [], body.state ?? { step: "free" });
    }
    if (data) {
      await saveSession(req, body, data);
      return NextResponse.json(data);
    }

    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch chatbot response from backend API" },
        { status: response.status }
      );
    }

    const aiData = await response.json();

    // "Giúp tôi đặt hàng <tên sản phẩm>" -> thêm luôn sản phẩm đó vào giỏ và mở form đặt hàng trong chat
    // (chỉ khi tên khớp rõ ràng 1 sản phẩm AI vừa tìm; mơ hồ thì để khách bấm chọn trên thẻ)
    const ordered = pickOrderedProduct(String(body.message ?? ""), Array.isArray(aiData.products) ? aiData.products : []);
    if (ordered) {
      const r = await addToChatCart(ordered.product.id, null, ordered.quantity);
      if (!r.ok && "variantChoice" in r && r.variantChoice) {
        aiData.reply = `${aiData.reply}\n\n${r.message}`;
        aiData.variantChoice = { ...r.variantChoice, buyNow: true };
      } else if (r.ok) {
        aiData.reply = r.message;
        aiData.products = undefined;
        aiData.options = undefined;
        aiData.startCheckout = true; // khung chat hiện thẻ "Đơn hàng của bạn" để khách xác nhận
      } else {
        aiData.reply = `${aiData.reply}\n\n⚠️ ${r.message}`;
      }
    }

    await saveSession(req, body, aiData);
    return NextResponse.json(aiData);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

/** Lưu phiên chat cho admin xem lại (cả câu trả lời AI lẫn câu trả lời giỏ hàng) */
async function saveSession(req: Request, body: Record<string, unknown>, data: Record<string, unknown>) {
  if (!body.sessionId || !Array.isArray(body.history)) return;
  const nextHistory = [
    // Bỏ ảnh base64 (vài MB) khi lưu phiên chat cho admin, chỉ đánh dấu là có ảnh
    ...body.history.map((m: Record<string, unknown>) => {
      if (!m || typeof m !== "object" || !m.image) return m;
      const { image: _image, ...rest } = m;
      return { ...rest, text: rest.text || "[Ảnh]" };
    }),
    {
      from: "bot",
      text: (data.reply as string) ?? "",
      time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      products: data.products,
    },
  ];
  await saveCustomerChatSession({
    sessionId: String(body.sessionId),
    customer: body.customer as Parameters<typeof saveCustomerChatSession>[0]["customer"],
    messages: nextHistory as Parameters<typeof saveCustomerChatSession>[0]["messages"],
    lastMessage: String(body.message ?? ""),
    userAgent: req.headers.get("user-agent"),
  });
}
