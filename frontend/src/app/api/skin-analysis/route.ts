import { NextResponse } from "next/server";
import { internalApiHeaders } from "@/lib/env";
import { getAuthContext } from "@/lib/auth";
import { saveSkinAnalysis } from "@/lib/skin-analyses";

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || "http://localhost:5000";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const response = await fetch(`${API_BASE_URL}/api/skin-analysis`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...internalApiHeaders(),
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: errorData.error || "Không thể kết nối với dịch vụ soi da AI" },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Lưu kết quả (không lưu ảnh) để khách xem lại trong tài khoản và cửa hàng thống kê ở trang quản trị
    const { user, guestToken } = await getAuthContext();
    const list = body?.images?.list;
    await saveSkinAnalysis({
      report: data,
      userId: user?.id ?? null,
      guestToken,
      quizAnswers: body?.quizAnswers,
      imageCount: Array.isArray(list) ? list.length : 0,
    });

    return NextResponse.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
