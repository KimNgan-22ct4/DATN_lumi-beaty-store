export const REVIEW_WINDOW_DAYS = 30; // được đánh giá trong 30 ngày kể từ khi giao
export const REVIEW_EDIT_DAYS = 7; // được sửa trong 7 ngày đầu sau khi viết
export const REVIEW_MAX_LENGTH = 1000;

export const STAR_LABELS = ["", "Rất tệ", "Không hài lòng", "Bình thường", "Hài lòng", "Rất hài lòng"];

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date | string, days: number) {
  return new Date(new Date(date).getTime() + days * DAY_MS);
}

export function canEditReview(createdAt: Date | string | null | undefined, now = new Date()) {
  if (!createdAt) return false;
  return addDays(createdAt, REVIEW_EDIT_DAYS).getTime() > now.getTime();
}

export function daysUntil(until: Date, now = new Date()) {
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS));
}

type GroupableReview = {
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: Date | null;
  user: { email: string };
};

/**
 * Gom các dòng đánh giá sinh ra từ cùng một lần gửi (khách đánh giá cả đơn một lần,
 * mỗi sản phẩm lưu một dòng): cùng khách, cùng số sao, cùng nội dung, cùng ngày.
 */
export function groupReviews<T extends GroupableReview>(reviews: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const r of reviews) {
    const day = r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : "";
    const key = JSON.stringify([r.user.email, r.rating, r.title ?? "", r.body ?? "", day]);
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  return [...groups.values()];
}
