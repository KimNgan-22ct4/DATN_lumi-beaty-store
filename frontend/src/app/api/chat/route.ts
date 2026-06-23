import { NextResponse } from "next/server";
import { saveCustomerChatSession } from "@/lib/customer-chat";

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

export async function POST(req: Request) {
  try {
    const body = await req.json();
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

    const data = await response.json();
    if (body.sessionId && Array.isArray(body.history)) {
      const nextHistory = [
        ...body.history,
        {
          from: "bot",
          text: data.reply ?? "",
          time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          products: data.products,
        },
      ];
      await saveCustomerChatSession({
        sessionId: String(body.sessionId),
        customer: body.customer,
        messages: nextHistory,
        lastMessage: String(body.message ?? ""),
        userAgent: req.headers.get("user-agent"),
      });
    }
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
