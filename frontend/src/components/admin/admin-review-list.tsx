"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Star, CheckCircle, XCircle, Trash2, MessageSquare, Clock, Reply, BadgeCheck, EyeOff, Eye } from "lucide-react";
import {
  approveReviewAction,
  rejectReviewAction,
  deleteReviewAction,
  replyReviewAction,
  type ReviewModerationResult,
} from "@/app/actions/admin-reviews";
import { useToast } from "@/components/ui/toast-provider";
import { formatCompactDate } from "@/lib/utils";
import { groupReviews } from "@/lib/reviews-shared";

type ReviewRow = {
  id: bigint;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  verified?: boolean;
  reply?: string | null;
  repliedAt?: Date | null;
  createdAt: Date | null;
  user: { name: string; email: string };
  product: { name: string; slug: string; images?: { path: string }[] };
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
    approved: { color: "#16a34a", label: "Đang hiển thị" },
    rejected: { color: "#dc2626", label: "Đã ẩn" },
  };
  const c = map[status] ?? { color: "#6b7280", label: status };
  return (
    <span className="rv-status" style={{ color: c.color, background: `${c.color}14` }}>
      <span className="rv-status__dot" style={{ background: c.color }} />
      {c.label}
    </span>
  );
}

function ReviewCard({ group }: { group: ReviewRow[] }) {
  const review = group[0];
  const ids = group.map((r) => r.id.toString()).join(",");
  const { success, error } = useToast();
  const [loading, setLoading] = useState<string | null>(null);
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState(review.reply ?? "");

  async function saveReply(text: string) {
    const fd = new FormData();
    fd.append("reviewId", ids);
    fd.append("reply", text);
    setLoading("reply");
    try {
      const result = await replyReviewAction(null, fd);
      if (result.ok) {
        success(result.message);
        setReplying(false);
      } else {
        error(result.message);
      }
    } finally {
      setLoading(null);
    }
  }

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
    fd.append("reviewId", ids);
    return fd;
  }

  return (
    <article className="rv-row">
      <div className="rv-row__products">
        {group.length > 1 && <span className="rv-row__count">{group.length} sản phẩm trong đơn</span>}
        {group.map((r) => {
          const thumb = r.product.images?.[0]?.path;
          return (
            <Link key={r.id.toString()} href={`/product/${r.product.slug}`} target="_blank" className="rv-row__product">
              <span className="rv-row__thumb">
                {thumb ? <Image src={thumb} alt={r.product.name} fill sizes="44px" style={{ objectFit: "cover" }} /> : null}
              </span>
              <span className="rv-row__product-name">{r.product.name}</span>
            </Link>
          );
        })}
        <StatusDot status={review.status} />
      </div>

      <div className="rv-row__main">
        <div className="rv-row__head">
          <div className="review-card__avatar">{review.user.name.charAt(0).toUpperCase()}</div>
          <div className="rv-row__who">
            <p className="review-card__user-name">
              {review.user.name}
              {review.verified ? (
                <span className="review-card__verified">
                  <BadgeCheck size={12} /> Đã mua hàng
                </span>
              ) : null}
            </p>
            <p className="review-card__user-email">{review.user.email}</p>
          </div>
        </div>

        <div className="review-card__rating">
          <Stars rating={review.rating} size={15} />
          <span className="review-card__rating-num">{review.rating}/5</span>
          <span className="review-card__date">
            <Clock size={12} />
            {review.createdAt ? formatCompactDate(review.createdAt) : "—"}
          </span>
        </div>

        {review.title && <p className="review-card__title">{review.title}</p>}
        {review.body && <p className="review-card__text">{review.body}</p>}

        {replying ? (
          <div className="review-card__reply-form">
            <textarea
              className="review-card__reply-input"
              rows={3}
              maxLength={1000}
              placeholder="Viết phản hồi cho khách, ví dụ: Lumi Beauty cảm ơn bạn đã tin tưởng và ủng hộ shop ạ!"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              autoFocus
            />
            <div className="review-card__reply-actions">
              <button
                type="button"
                className="btn-xs"
                disabled={loading !== null}
                onClick={() => {
                  setReplying(false);
                  setReplyText(review.reply ?? "");
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                className="btn-xs btn-approve"
                disabled={loading !== null || !replyText.trim()}
                onClick={() => saveReply(replyText)}
              >
                <Reply size={13} /> {review.reply ? "Lưu phản hồi" : "Gửi phản hồi"}
              </button>
            </div>
          </div>
        ) : review.reply ? (
          <div className="review-card__reply">
            <div className="review-card__reply-head">
              <strong>Phản hồi của cửa hàng</strong>
              {review.repliedAt ? <span>{formatCompactDate(review.repliedAt)}</span> : null}
            </div>
            <p>{review.reply}</p>
            <div className="review-card__reply-links">
              <button type="button" onClick={() => setReplying(true)} disabled={loading !== null}>
                Sửa
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!confirm("Xóa phản hồi này?")) return;
                  setReplyText("");
                  saveReply("");
                }}
                disabled={loading !== null}
              >
                Xóa
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="rv-row__actions">
          {!review.reply && !replying ? (
            <button className="btn-xs btn-reply" disabled={loading !== null} onClick={() => setReplying(true)}>
              <Reply size={13} />
              Phản hồi
            </button>
          ) : null}
          {review.status === "approved" && (
            <button
              className="btn-xs btn-reject"
              disabled={loading !== null}
              onClick={() =>
                action(() => rejectReviewAction(null, buildFormData("reject")), "Đã ẩn đánh giá khỏi trang sản phẩm.")
              }
            >
              <EyeOff size={13} />
              Ẩn
            </button>
          )}
          {review.status === "rejected" && (
            <button
              className="btn-xs btn-approve"
              disabled={loading !== null}
              onClick={() =>
                action(() => approveReviewAction(null, buildFormData("approve")), "Đã hiện lại đánh giá.")
              }
            >
              <Eye size={13} />
              Hiện lại
            </button>
          )}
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
    </article>
  );
}

const TAB_LABEL = {
  all: "Tất cả",
  unreplied: "Chưa phản hồi",
  pending: "Chờ duyệt",
  approved: "Đang hiển thị",
  rejected: "Đã ẩn",
} as const;

export function AdminReviewList({ reviews }: Props) {
  const [tab, setTab] = useState<"all" | "unreplied" | "pending" | "approved" | "rejected">("all");

  const groups = groupReviews(reviews);
  const unreplied = (g: ReviewRow[]) => !g[0].reply && g[0].status !== "rejected";
  const filtered =
    tab === "all"
      ? groups
      : tab === "unreplied"
        ? groups.filter(unreplied)
        : groups.filter((g) => g[0].status === tab);

  const counts = {
    all: groups.length,
    unreplied: groups.filter(unreplied).length,
    pending: groups.filter((g) => g[0].status === "pending").length,
    approved: groups.filter((g) => g[0].status === "approved").length,
    rejected: groups.filter((g) => g[0].status === "rejected").length,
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
      <div className="reviews-tabs">
        {(["all", "unreplied", "pending", "approved", "rejected"] as const)
          .filter((t) => t !== "pending" || counts.pending > 0)
          .map((t) => (
          <button
            key={t}
            className={`reviews-tab ${tab === t ? "reviews-tab--active" : ""}`}
            onClick={() => setTab(t)}
          >
            {TAB_LABEL[t]}
            {counts[t] > 0 && <span className="reviews-tab__count">{counts[t]}</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="reviews-empty reviews-empty--small">
          <p>Không có đánh giá nào trong mục này.</p>
        </div>
      ) : (
        <div className="rv-list">
          {filtered.map((group) => (
            <ReviewCard key={group.map((r) => r.id.toString()).join(",")} group={group} />
          ))}
        </div>
      )}
    </div>
  );
}
