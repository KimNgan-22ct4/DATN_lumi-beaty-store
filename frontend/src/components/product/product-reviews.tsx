"use client";

import { useState, useEffect } from "react";
import { useActionState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { createReviewAction, type ReviewResult } from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";
import type { ReviewWithUser } from "@/lib/store";
import { formatCompactDate } from "@/lib/utils";

type Props = {
  productId: string;
  reviews: ReviewWithUser[];
  stats: { average: number | null; count: number; distribution: number[] };
  userLoggedIn: boolean;
};

function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="star-picker" aria-label="Chọn số sao">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          className={`star-picker__star ${value >= s ? "star-picker__star--filled" : ""}`}
          onClick={() => onChange(s)}
          aria-label={`${s} sao`}
        >
          <Star size={28} strokeWidth={1.5} />
        </button>
      ))}
      <span className="star-picker__label">
        {value === 0 ? "Chọn đánh giá" : `${sStars(value)} sao`}
      </span>
    </div>
  );
}

function sStars(n: number): string {
  return ["", "Rất tệ", "Tệ", "Bình thường", "Tốt", "Tuyệt vời"][n] ?? "";
}

function ReviewItem({ review }: { review: ReviewWithUser }) {
  return (
    <article className="review-item">
      <header className="review-item__header">
        <div className="review-item__meta">
          <div className="review-item__stars" aria-label={`${review.rating} sao`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={14}
                className={i < review.rating ? "star--filled" : "star--empty"}
              />
            ))}
          </div>
          <span className="review-item__author">{review.user.name}</span>
          {/* Dữ liệu đi qua API backend (JSON) nên createdAt là chuỗi, không phải Date */}
          {review.createdAt ? (
            <time className="review-item__date" dateTime={new Date(review.createdAt).toISOString()}>
              {formatCompactDate(review.createdAt)}
            </time>
          ) : null}
        </div>
      </header>

      {review.title ? (
        <h3 className="review-item__title">{review.title}</h3>
      ) : null}

      <p className="review-item__body">{review.body}</p>

      {review.reply ? (
        <div className="review-item__reply">
          <strong>Phản hồi từ cửa hàng:</strong> {review.reply}
        </div>
      ) : null}
    </article>
  );
}

export function ProductReviews({ productId, reviews, stats, userLoggedIn }: Props) {
  const router = useRouter();
  const { success, error } = useToast();
  const prevState = useRef<ReviewResult | null>(null);
  const [state, formAction, isPending] = useActionState<ReviewResult, FormData>(
    createReviewAction,
    null as unknown as ReviewResult,
  );

  function handleResult(result: ReviewResult) {
    if (!result || result === prevState.current) return;
    prevState.current = result;
    if (result.ok) {
      success(result.message);
      router.refresh();
    } else {
      error(result.message);
    }
  }

  useEffect(() => {
    if (state) handleResult(state);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const pct = (n: number) =>
    stats.count > 0 ? Math.round((n / stats.count) * 100) : 0;

  return (
    <section className="reviews-section" aria-label="Đánh giá sản phẩm">
      <div className="reviews-section__header">
        <h2 className="reviews-section__title">Đánh giá sản phẩm</h2>
        {stats.count > 0 && (
          <p className="reviews-section__sub">{stats.count} đánh giá</p>
        )}
      </div>

      {/* Stats */}
      {stats.count > 0 ? (
        <div className="reviews-overview">
          <div className="reviews-overview__score">
            <span className="reviews-overview__big">{stats.average}</span>
            <div className="reviews-overview__stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={16}
                  className={
                    stats.average != null && s <= Math.round(stats.average)
                      ? "star--filled"
                      : "star--empty"
                  }
                />
              ))}
            </div>
          </div>
          <div className="reviews-overview__bars">
            {[5, 4, 3, 2, 1].map((star) => (
              <div key={star} className="reviews-overview__bar-row">
                <span className="reviews-overview__bar-label">{star}</span>
                <Star size={12} className="star--filled" />
                <div className="reviews-overview__bar-track">
                  <div
                    className="reviews-overview__bar-fill"
                    style={{ width: `${pct(stats.distribution[star - 1] ?? 0)}%` }}
                  />
                </div>
                <span className="reviews-overview__bar-count">
                  {stats.distribution[star - 1] ?? 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : userLoggedIn ? (
        <p className="reviews-empty-hint">Hãy là người đầu tiên viết đánh giá!</p>
      ) : (
        <p className="reviews-empty-hint">Chưa có đánh giá nào. Hãy là người đầu tiên!</p>
      )}

      {/* Write review */}
      {userLoggedIn ? (
        <div className="review-form-panel">
          <h3 className="review-form-panel__title">Viết đánh giá của bạn</h3>
          <form action={formAction} className="review-form">
            <input type="hidden" name="productId" value={productId} />

            <div className="review-form__field">
              <StarPickerInput name="rating" />
            </div>

            <div className="review-form__field">
              <label htmlFor="rev-title" className="review-form__label">
                Tiêu đề (tùy chọn)
              </label>
              <input
                type="text"
                id="rev-title"
                name="title"
                className="review-form__input"
                placeholder="Tóm tắt đánh giá"
                maxLength={120}
              />
            </div>

            <div className="review-form__field">
              <label htmlFor="rev-body" className="review-form__label">
                Nội dung <span className="text-red-500">*</span>
              </label>
              <textarea
                id="rev-body"
                name="body"
                className="review-form__textarea"
                placeholder="Chia sẻ trải nghiệm của bạn với sản phẩm này..."
                rows={4}
                required
                minLength={10}
              />
            </div>

            <div className="review-form__actions">
              <button type="submit" className="btn-primary" disabled={isPending}>
                {isPending ? "Đang gửi…" : "Gửi đánh giá"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="review-form-panel review-form-panel--login">
          <p>
            Vui lòng{" "}
            <a href="/login" className="underline">
              đăng nhập
            </a>{" "}
            để viết đánh giá.
          </p>
        </div>
      )}

      {/* List */}
      {reviews.length > 0 ? (
        <div className="reviews-list">
          {reviews.map((r) => (
            <ReviewItem key={r.id.toString()} review={r} />
          ))}
        </div>
      ) : (
        <p className="reviews-empty">Chưa có đánh giá nào được duyệt.</p>
      )}
    </section>
  );
}

/* ── Star picker ──────────────────────────────── */

function StarPickerInput({ name }: { name: string }) {
  const [value, setValue] = useState(0);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <StarPicker value={value} onChange={setValue} />
    </>
  );
}
