"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type ReviewModerationResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/* ── Approve review ──────────────────────────────────────────────── */

export async function approveReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const reviewIdRaw = String(formData.get("reviewId") ?? "");
  if (!reviewIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const reviewId = BigInt(reviewIdRaw);

  try {
    await prisma.review.update({
      where: { id: reviewId },
      data: { status: "approved" },
    });
  } catch {
    return { ok: false, message: "Không thể duyệt đánh giá." };
  }

  revalidatePath("/admin/reviews");
  return { ok: true, message: "Đánh giá đã được duyệt." };
}

/* ── Reject review ──────────────────────────────────────────────── */

export async function rejectReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const reviewIdRaw = String(formData.get("reviewId") ?? "");
  if (!reviewIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const reviewId = BigInt(reviewIdRaw);

  try {
    await prisma.review.update({
      where: { id: reviewId },
      data: { status: "rejected" },
    });
  } catch {
    return { ok: false, message: "Không thể từ chối đánh giá." };
  }

  revalidatePath("/admin/reviews");
  return { ok: true, message: "Đánh giá đã bị từ chối." };
}

/* ── Delete review ──────────────────────────────────────────────── */

export async function deleteReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewModerationResult> {
  await requireAdmin();

  const reviewIdRaw = String(formData.get("reviewId") ?? "");
  if (!reviewIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const reviewId = BigInt(reviewIdRaw);

  try {
    await prisma.review.delete({ where: { id: reviewId } });
  } catch {
    return { ok: false, message: "Không thể xóa đánh giá." };
  }

  revalidatePath("/admin/reviews");
  return { ok: true, message: "Đánh giá đã được xóa." };
}
