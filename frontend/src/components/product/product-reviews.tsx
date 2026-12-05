"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Star, ThumbsUp } from "lucide-react";
import {
  createReviewAction,
  toggleReviewHelpfulAction,
  type ReviewResult,
} from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";
import type { ReviewWithUser } from "@/lib/store";
import { STAR_LABELS } from "@/lib/reviews-shared";
import { StarPicker } from "@/components/ui/star-picker";
import { ReviewTextarea } from "@/components/ui/review-textarea";
import { formatCompactDate } from "@/lib/utils";

type Viewer = {
  loggedIn: boolean;
  userId: string | null;
  canReview: boolean;
  reviewMessage: string | null;
  votedIds: string[];
};

type Props = {
  productId: string;
  reviews: ReviewWithUser[];
  stats: { average: number | null; count: number; distribution: number[] };
  viewer: Viewer;
};

type SortKey = "helpful" | "newest";

function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <div className="review-item__stars" aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={size} className={s <= value ? "star--filled" : "star--empty"} />
      ))}
    </div>
  );
}

function ReviewItem({ review, viewer }: { review: ReviewWithUser; viewer: Viewer }) {
  const router = useRouter();
  const { error } = useToast();
  const id = review.id.toString();
  const [voted, setVoted] = useState(viewer.votedIds.includes(id));
  const [count, setCount] = useState(review.helpfulCount ?? 0);
  const [pending, startTransition] = useTransition();
  const isMine = viewer.userId != null && String(review.userId) === viewer.userId;

  function toggleHelpful() {
    if (!viewer.loggedIn) {
      router.push("/login");
      return;
    }
    startTransition(async () => {
      const res = await toggleReviewHelpfulAction(id);
      if (res.ok) {
        setVoted(res.voted);
        setCount(res.count);
      } else {
        error(res.message);
      }
    });
  }

  return (
    <article className="review-item">
      <header className="review-item__header">
        <div className="review-item__meta">
          <StarRow value={review.rating} />
          <span className="review-item__label">{STAR_LABELS[review.rating]}</span>
          <span className="review-item__author">{review.user.name}</span>
          {review.createdAt ? (
            <time className="review-item__date" dateTime={new Date(review.createdAt).toISOString()}>
              {formatCompactDate(review.createdAt)}
            </time>
          ) : null}
        </div>
        {review.verified ? (
          <span className="review-item__verified">
            <BadgeCheck size={13} aria-hidden /> Đã mua hàng
          </span>
        ) : null}
      </header>

      {review.title ? <h3 className="review-item__title">{review.title}</h3> : null}

      {review.body ? <p className="review-item__body">{review.body}</p> : null}

      {review.reply ? (
        <div className="review-item__reply">
          <strong>Phản hồi từ cửa hàng:</strong> {review.reply}
        </div>
      ) : null}

      <footer className="review-item__footer">
        <button
          type="button"
          className={`review-helpful ${voted ? "is-active" : ""}`}
          onClick={toggleHelpful}
          disabled={pending || isMine}
          title={isMine ? "Đánh giá của bạn" : "Đánh giá này hữu ích với bạn?"}
        >
          <ThumbsUp size={13} aria-hidden /> Hữu ích{count > 0 ? ` (${count})` : ""}
        </button>
      </footer>
    </article>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const router = useRouter();
  const { success, error } = useToast();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const handled = useRef<ReviewResult | null>(null);
  const [state, formAction, isPending] = useActionState<ReviewResult, FormData>(
    createReviewAction,
    null as unknown as ReviewResult,
  );

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      success(state.message);
      router.refresh();
    } else {
      error(state.message);
    }
  }, [state, success, error, router]);

  return (
    <div className="review-form-panel">
      <h3 className="review-form-panel__title">Viết đánh giá của bạn</h3>
      <form action={formAction} className="review-form">
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="rating" value={rating} />

        <div className="review-form__field">
          <StarPicker value={rating} onChange={setRating} />
        </div>

        <div className="review-form__field">
          <label htmlFor="rev-body" className="review-form__label">
            Nội dung
          </label>
          <ReviewTextarea id="rev-body" value={body} onChange={setBody} />
        </div>

        <div className="review-form__actions">
          <button
            type="submit"
            className="btn-primary"
            disabled={isPending || rating === 0}
          >
            {isPending ? "Đang gửi…" : "Gửi đánh giá"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ProductReviews({ productId, reviews, stats, viewer }: Props) {
  const [sort, setSort] = useState<SortKey>("helpful");
  const [starFilter, setStarFilter] = useState<number | null>(null);

  const shown = useMemo(() => {
    const list = starFilter ? reviews.filter((r) => r.rating === starFilter) : [...reviews];
    const time = (r: ReviewWithUser) => (r.createdAt ? new Date(r.createdAt).getTime() : 0);
    list.sort((a, b) =>
      sort === "helpful"
        ? (b.helpfulCount ?? 0) - (a.helpfulCount ?? 0) || time(b) - time(a)
        : time(b) - time(a),
    );
    return list;
  }, [reviews, sort, starFilter]);

  const pct = (n: number) => (stats.count > 0 ? Math.round((n / stats.count) * 100) : 0);

  return (
    <section className="reviews-section" aria-label="Đánh giá sản phẩm">
      <div className="reviews-section__header">
        <h2 className="reviews-section__title">Đánh giá sản phẩm</h2>
        {stats.count > 0 && <p className="reviews-section__sub">{stats.count} đánh giá</p>}
      </div>

      {stats.count > 0 ? (
        <div className="reviews-overview">
          <div className="reviews-overview__score">
            <span className="reviews-overview__big">{stats.average}</span>
            <div className="reviews-overview__stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={16}
                  className={stats.average != null && s <= Math.round(stats.average) ? "star--filled" : "star--empty"}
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
                <span className="reviews-overview__bar-count">{stats.distribution[star - 1] ?? 0}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="reviews-empty-hint">Chưa có đánh giá nào cho sản phẩm này.</p>
      )}

      {viewer.canReview ? (
        <ReviewForm productId={productId} />
      ) : (
        <div className="review-form-panel review-form-panel--login">
          {viewer.loggedIn ? (
            <p>
              {viewer.reviewMessage ?? "Bạn chưa thể đánh giá sản phẩm này."}{" "}
              {viewer.reviewMessage?.startsWith("Chỉ khách") ? (
                <>Sau khi nhận hàng, bạn có thể đánh giá trong mục <a href="/account?tab=orders" className="underline">Đơn hàng của tôi</a>.</>
              ) : null}
            </p>
          ) : (
            <p>
              Vui lòng{" "}
              <a href="/login" className="underline">
                đăng nhập
              </a>{" "}
              để đánh giá. Chỉ khách đã mua và nhận hàng mới được đánh giá.
            </p>
          )}
        </div>
      )}

      {reviews.length > 0 ? (
        <div className="reviews-toolbar">
          <div className="reviews-toolbar__group" role="group" aria-label="Sắp xếp">
            {(
              [
                ["helpful", "Hữu ích nhất"],
                ["newest", "Mới nhất"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`reviews-chip ${sort === key ? "is-active" : ""}`}
                onClick={() => setSort(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="reviews-toolbar__group" role="group" aria-label="Lọc theo số sao">
            <button
              type="button"
              className={`reviews-chip ${starFilter == null ? "is-active" : ""}`}
              onClick={() => setStarFilter(null)}
            >
              Tất cả
            </button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button
                key={s}
                type="button"
                className={`reviews-chip ${starFilter === s ? "is-active" : ""}`}
                onClick={() => setStarFilter(s)}
              >
                {s} ★ ({stats.distribution[s - 1] ?? 0})
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {shown.length > 0 ? (
        <div className="reviews-list">
          {shown.map((r) => (
            <ReviewItem key={r.id.toString()} review={r} viewer={viewer} />
          ))}
        </div>
      ) : reviews.length > 0 ? (
        <p className="reviews-empty">Không có đánh giá {starFilter} sao.</p>
      ) : (
        <p className="reviews-empty">Chưa có đánh giá nào.</p>
      )}
    </section>
  );
}
