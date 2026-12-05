"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type ReviewModerationResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/** "12" hoặc "12,13,14": một lần gửi đánh giá cho cả đơn tạo nhiều dòng, admin thao tác cùng lúc */
function parseIds(formData: FormData): bigint[] | null {
  const raw = String(formData.get("reviewId") ?? "");
  const parts = raw.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length === 0 || parts.some((x) => !/^\d+$/.test(x))) return null;
  return parts.map((x) => BigInt(x));
}

async function revalidateReviewPages(ids: bigint[]) {
  const rows = await prisma.review.findMany({ where: { id: { in: ids } }, select: { product: { select: { slug: true } } } });
  revalidatePath("/admin/reviews");
  revalidatePath("/account");
  for (const slug of new Set(rows.map((r) => r.product.slug))) revalidatePath(`/product/${slug}`);
}

export async function approveReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const ids = parseIds(formData);
  if (!ids) return { ok: false, message: "ID không hợp lệ." };

  try {
    await prisma.review.updateMany({
      where: { id: { in: ids } },
      data: { status: "approved" },
    });
  } catch {
    return { ok: false, message: "Không thể duyệt đánh giá." };
  }

  await revalidateReviewPages(ids);
  return { ok: true, message: "Đánh giá đã được duyệt." };
}

export async function rejectReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const ids = parseIds(formData);
  if (!ids) return { ok: false, message: "ID không hợp lệ." };

  try {
    await prisma.review.updateMany({
      where: { id: { in: ids } },
      data: { status: "rejected" },
    });
  } catch {
    return { ok: false, message: "Không thể từ chối đánh giá." };
  }

  await revalidateReviewPages(ids);
  return { ok: true, message: "Đánh giá đã bị từ chối." };
}

export async function deleteReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const ids = parseIds(formData);
  if (!ids) return { ok: false, message: "ID không hợp lệ." };

  const slugs = await prisma.review.findMany({ where: { id: { in: ids } }, select: { product: { select: { slug: true } } } });
  try {
    await prisma.review.deleteMany({ where: { id: { in: ids } } });
  } catch {
    return { ok: false, message: "Không thể xóa đánh giá." };
  }

  revalidatePath("/admin/reviews");
  revalidatePath("/account");
  for (const slug of new Set(slugs.map((r) => r.product.slug))) revalidatePath(`/product/${slug}`);
  return { ok: true, message: "Đánh giá đã được xóa." };
}

export async function replyReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const ids = parseIds(formData);
  if (!ids) return { ok: false, message: "ID không hợp lệ." };
  const reply = String(formData.get("reply") ?? "").trim();
  if (reply.length > 1000) return { ok: false, message: "Phản hồi tối đa 1000 ký tự." };

  try {
    await prisma.review.updateMany({
      where: { id: { in: ids } },
      data: reply ? { reply, repliedAt: new Date() } : { reply: null, repliedAt: null },
    });
  } catch {
    return { ok: false, message: "Không thể lưu phản hồi." };
  }

  await revalidateReviewPages(ids);
  return { ok: true, message: reply ? "Đã gửi phản hồi cho khách." : "Đã xóa phản hồi." };
}
