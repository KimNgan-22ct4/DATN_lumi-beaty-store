import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getMediaCategories, listMedia, resolveCategoryIds } from "@/lib/media";

/** Danh sách ảnh trong kho cho hộp "Chọn từ kho ảnh" ở form sản phẩm. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = req.nextUrl.searchParams;
  const categories = await getMediaCategories();
  const result = await listMedia(
    params.get("q")?.trim() ?? "",
    Number(params.get("page")) || 1,
    resolveCategoryIds(categories, params.get("cat") ?? undefined),
  );
  return NextResponse.json({ ...result, categories });
}
