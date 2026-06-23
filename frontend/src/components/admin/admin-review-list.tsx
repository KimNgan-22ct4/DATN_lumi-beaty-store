"use client";

import { useState } from "react";
import Link from "next/link";
import { Star, CheckCircle, XCircle, Trash2, MessageSquare, Clock } from "lucide-react";
import {
  approveReviewAction,
  rejectReviewAction,
  deleteReviewAction,
  type ReviewModerationResult,
} from "@/app/actions/admin-reviews";
import { useToast } from "@/components/ui/toast-provider";
import { formatCompactDate } from "@/lib/utils";

type ReviewRow = {
  id: bigint;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  createdAt: Date | null;
  user: { name: string; email: string };
  product: { name: string; slug: string };
};

type Props = { reviews: ReviewRow[] };

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= rating ? "star--filled" : "star--empty"}
          fill={s <= rating ? "currentColor" : "none"}
        />
      ))}
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  const map: Record<string, { color: string; label: string }> = {
    pending: { color: "#f59e0b", label: "Chờ duyệt" },
    approved: { color: "#16a34a", label: "Đã duyệt" },
    rejected: { color: "#dc2626", label: "Từ chối" },
  };
  const c = map[status] ?? { color: "#6b7280", label: status };
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: c.color }}>
      <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: c.color }} />
      {c.label}
    </span>
  );
}

function ReviewCard({ review }: { review: ReviewRow }) {
  const { success, error } = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  async function action(handler: () => Promise<ReviewModerationResult>, msg: string) {
    setLoading(handler.name);
    try {
      const result = await handler();
      if (result.ok) success(msg);
      else error(result.message);
    } finally {
      setLoading(null);
    }
  }

  function buildFormData(_actionKey: string) {
    const fd = new FormData();
    fd.append("reviewId", review.id.toString());
    return fd;
  }

  return (
    <div className="review-card">
      <div className="review-card__header">
        <div className="review-card__product">
          <span className="review-card__product-label">Sản phẩm</span>
          <Link
            href={`/product/${review.product.slug}`}
            className="review-card__product-name"
            target="_blank"
          >
            {review.product.name}
          </Link>
        </div>
        <StatusDot status={review.status} />
      </div>

      <div className="review-card__body">
        <div className="review-card__user">
          <div className="review-card__avatar">{review.user.name.charAt(0).toUpperCase()}</div>
          <div>
            <p className="review-card__user-name">{review.user.name}</p>
            <p className="review-card__user-email">{review.user.email}</p>
          </div>
        </div>

        <div className="review-card__rating">
          <Stars rating={review.rating} size={16} />
          <span className="review-card__rating-num">{review.rating}/5</span>
        </div>

        {review.title && (
          <p className="review-card__title">{review.title}</p>
        )}
        {review.body && (
          <p className="review-card__text">{review.body}</p>
        )}
      </div>

      <div className="review-card__footer">
        <span className="review-card__date">
          <Clock size={12} />
          {review.createdAt ? formatCompactDate(review.createdAt) : "—"}
        </span>
        <div className="review-card__actions">
          {review.status === "pending" && (
            <>
              <button
                className="btn-xs btn-approve"
                disabled={loading !== null}
                onClick={() =>
                  action(
                    () => approveReviewAction(null, buildFormData("approve")),
                    "Đã duyệt đánh giá.",
                  )
                }
              >
                <CheckCircle size={13} />
                Duyệt
              </button>
              <button
                className="btn-xs btn-reject"
                disabled={loading !== null}
                onClick={() =>
                  action(
                    () => rejectReviewAction(null, buildFormData("reject")),
                    "Đã từ chối đánh giá.",
                  )
                }
              >
                <XCircle size={13} />
                Từ chối
              </button>
            </>
          )}
          <button
            className="btn-xs btn-danger"
            disabled={loading !== null}
            onClick={() => {
              if (!confirm("Xóa đánh giá này?")) return;
              action(
                () => deleteReviewAction(null, buildFormData("delete")),
                "Đã xóa đánh giá.",
              );
            }}
          >
            <Trash2 size={13} />
            Xóa
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminReviewList({ reviews }: Props) {
  const [tab, setTab] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const filtered =
    tab === "all"
      ? reviews
      : reviews.filter((r) => r.status === tab);

  const counts = {
    all: reviews.length,
    pending: reviews.filter((r) => r.status === "pending").length,
    approved: reviews.filter((r) => r.status === "approved").length,
    rejected: reviews.filter((r) => r.status === "rejected").length,
  };

  if (reviews.length === 0) {
    return (
      <div className="reviews-empty">
        <MessageSquare size={48} strokeWidth={1} />
        <p className="reviews-empty__title">Chưa có đánh giá nào</p>
        <p className="reviews-empty__sub">Đánh giá sản phẩm từ khách hàng sẽ xuất hiện tại đây.</p>
      </div>
    );
  }

  return (
    <div className="reviews-manager">
      {/* Tabs */}
      <div className="reviews-tabs">
        {(["all", "pending", "approved", "rejected"] as const).map((t) => (
          <button
            key={t}
            className={`reviews-tab ${tab === t ? "reviews-tab--active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "all" ? "Tất cả" : t === "pending" ? "Chờ duyệt" : t === "approved" ? "Đã duyệt" : "Từ chối"}
            {counts[t] > 0 && <span className="reviews-tab__count">{counts[t]}</span>}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="reviews-empty reviews-empty--small">
          <p>Không có đánh giá nào trong mục này.</p>
        </div>
      ) : (
        <div className="reviews-grid">
          {filtered.map((review) => (
            <ReviewCard key={review.id.toString()} review={review} />
          ))}
        </div>
      )}
    </div>
  );
}
