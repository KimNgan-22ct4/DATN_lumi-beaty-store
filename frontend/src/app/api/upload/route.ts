import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { MediaError, saveMediaUpload, toMediaItem } from "@/lib/media";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const categoryRaw = String(formData.get("categoryId") ?? "");
    const category = /^\d+$/.test(categoryRaw)
      ? await prisma.category.findUnique({ where: { id: BigInt(categoryRaw) }, select: { id: true } })
      : null;

    const { row, duplicate } = await saveMediaUpload(file, user.id, category?.id ?? null);
    return NextResponse.json({ ...toMediaItem(row), duplicate });
  } catch (err) {
    if (err instanceof MediaError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("[upload API]", err);
    return NextResponse.json(
      { error: "Lỗi khi lưu file. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}
