import { prisma } from "@/lib/prisma";
import { REVIEW_MAX_LENGTH, REVIEW_WINDOW_DAYS, addDays } from "@/lib/reviews-shared";

const DELIVERED = "delivered";

export async function getLastDeliveryDate(userId: bigint, productId: bigint): Promise<Date | null> {
  const order = await prisma.order.findFirst({
    where: {
      userId,
      OR: [{ status: DELIVERED }, { fulfillmentStatus: DELIVERED }],
      items: { some: { productId } },
    },
    orderBy: [{ deliveredAt: { sort: "desc", nulls: "last" } }, { placedAt: "desc" }],
    select: { deliveredAt: true, updatedAt: true, placedAt: true, createdAt: true },
  });
  if (!order) return null;
  return order.deliveredAt ?? order.updatedAt ?? order.placedAt ?? order.createdAt ?? null;
}

export type ReviewEligibility =
  | { ok: true; deadline: Date }
  | { ok: false; reason: "not_purchased" | "expired" | "already"; message: string };

/** Chỉ người đã nhận hàng mới được đánh giá, trong 30 ngày, mỗi sản phẩm một lần. */
export async function getReviewEligibility(userId: bigint, productId: bigint): Promise<ReviewEligibility> {
  const delivered = await getLastDeliveryDate(userId, productId);
  if (!delivered) {
    return {
      ok: false,
      reason: "not_purchased",
      message: "Chỉ khách đã mua và nhận hàng sản phẩm này mới được đánh giá.",
    };
  }

  const already = await prisma.review.findFirst({
    where: { userId, productId, status: { not: "rejected" } },
    select: { id: true },
  });
  if (already) {
    return { ok: false, reason: "already", message: "Bạn đã đánh giá sản phẩm này rồi." };
  }

  const deadline = addDays(delivered, REVIEW_WINDOW_DAYS);
  if (deadline.getTime() < Date.now()) {
    return {
      ok: false,
      reason: "expired",
      message: `Đã quá ${REVIEW_WINDOW_DAYS} ngày kể từ khi nhận hàng nên không thể đánh giá nữa.`,
    };
  }
  return { ok: true, deadline };
}

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|vn|net|org|info|xyz|shop|online|site|me|ly)\b)/i;
const PHONE = /(\+?84|0)[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}/;
const ADS = /(zalo|telegram|inbox|ib\s+mình|liên hệ\s+(mình|em|sđt)|giá sỉ|order hàng|kiếm tiền|mã giảm giá tại)/i;
const REPEATED_CHAR = /(.)\1{6,}/u;
const BAD_WORDS = [
  "đm", "dm", "đmm", "dmm", "vcl", "vkl", "vl", "đéo", "deo me", "địt", "dit me", "lồn", "lon me",
  "cặc", "buồi", "đĩ", "óc chó", "súc vật", "mẹ mày", "con chó", "fuck", "shit",
];

function hasBadWord(text: string) {
  const lower = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ")} `;
  return BAD_WORDS.some((w) => lower.includes(` ${w} `));
}

export function checkReviewContent(text: string): string | null {
  if (!text) return null;
  if (text.length > REVIEW_MAX_LENGTH) {
    return `Nội dung đánh giá tối đa ${REVIEW_MAX_LENGTH} ký tự.`;
  }
  if (LINK.test(text)) return "Đánh giá không được chứa đường link.";
  if (PHONE.test(text)) return "Đánh giá không được chứa số điện thoại.";
  if (ADS.test(text)) return "Đánh giá có dấu hiệu quảng cáo, vui lòng chỉ chia sẻ trải nghiệm về sản phẩm.";
  if (REPEATED_CHAR.test(text)) return "Nội dung có ký tự lặp lại quá nhiều.";
  if (hasBadWord(text)) return "Đánh giá có từ ngữ không phù hợp, vui lòng chỉnh lại.";

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 5 && new Set(words).size / words.length < 0.35) {
    return "Nội dung lặp lại nhiều lần, vui lòng viết cụ thể hơn.";
  }

  return null;
}
