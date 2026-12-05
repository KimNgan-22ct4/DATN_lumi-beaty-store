"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Pencil, Star, X } from "lucide-react";
import { createOrderReviewsAction, updateOrderReviewsAction } from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";
import { StarPicker } from "@/components/ui/star-picker";
import { ReviewTextarea } from "@/components/ui/review-textarea";
import { REVIEW_WINDOW_DAYS } from "@/lib/reviews-shared";

export type ExistingReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: string;
  createdAt: string | null;
  reply?: string | null;
  editDaysLeft: number;
};

export type ReviewableItem = {
  productId: string;
  name: string;
  variant: string | null;
  image: string | null;
};

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="order-review__stars" aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={size} className={s <= value ? "star--filled" : "star--empty"} />
      ))}
    </span>
  );
}

type ModalEntry = {
  key: string;
  item: ReviewableItem;
  rating: number;
  body: string;
};

function ReviewModal({
  entries: initial,
  editing,
  onClose,
}: {
  entries: ModalEntry[];
  editing: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { success, error } = useToast();
  const [pending, startTransition] = useTransition();
  const [entries, setEntries] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const update = (key: string, patch: Partial<ModalEntry>) =>
    setEntries((prev) => prev.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  const done = (e: ModalEntry) => e.rating > 0;
  const doneCount = entries.filter(done).length;
  const canSubmit = doneCount === entries.length && !pending;

  function submit() {
    startTransition(async () => {
      const fd = new FormData();
      for (const e of entries) {
        fd.append(editing ? "reviewId" : "productId", e.key);
        fd.set(`rating:${e.key}`, String(e.rating));
        fd.set(`body:${e.key}`, e.body);
      }
      const res = editing ? await updateOrderReviewsAction(fd) : await createOrderReviewsAction(fd);
      if (!res.ok) {
        setMessage(res.message);
        error(res.message);
        return;
      }
      success(res.message);
      onClose();
      router.refresh();
    });
  }

  return (
    <div className="review-modal" role="dialog" aria-modal="true" aria-label="Đánh giá sản phẩm" onClick={() => !pending && onClose()}>
      <div className="review-modal__box" onClick={(e) => e.stopPropagation()}>
        <header className="review-modal__head">
          <h2>{editing ? "Sửa đánh giá" : "Đánh giá sản phẩm"}</h2>
          <button type="button" className="review-modal__close" onClick={onClose} disabled={pending} aria-label="Đóng">
            <X size={20} />
          </button>
        </header>

        <div className="review-modal__list">
          {entries.map((e) => (
            <div key={e.key} className="review-modal__item">
              <div className="review-modal__product">
                <div className="review-modal__thumb">
                  {e.item.image ? <Image src={e.item.image} alt={e.item.name} fill sizes="56px" /> : null}
                </div>
                <div>
                  <p className="review-modal__name">{e.item.name}</p>
                  {e.item.variant ? <p className="review-modal__variant">Phân loại: {e.item.variant}</p> : null}
                </div>
              </div>
              <div className="review-modal__rate">
                <span className="review-modal__label">Chất lượng sản phẩm</span>
                <StarPicker value={e.rating} onChange={(v) => update(e.key, { rating: v })} size={26} />
              </div>
              <ReviewTextarea value={e.body} onChange={(v) => update(e.key, { body: v })} />
            </div>
          ))}
          {message ? <p className="review-modal__error">{message}</p> : null}
        </div>

        <footer className="review-modal__foot">
          {entries.length > 1 ? (
            <span className="review-modal__progress">
              Đã đánh giá {doneCount}/{entries.length} sản phẩm
            </span>
          ) : null}
          <button type="button" className="btn-secondary" onClick={onClose} disabled={pending}>
            Trở lại
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={!canSubmit}>
            {pending ? "Đang gửi…" : editing ? "Lưu thay đổi" : "Gửi đánh giá"}
          </button>
        </footer>
      </div>
    </div>
  );
}

export function OrderReviewSection({
  pendingItems,
  reviewed,
  daysLeft,
}: {
  pendingItems: ReviewableItem[];
  reviewed: { item: ReviewableItem; review: ExistingReview }[];
  daysLeft: number | null;
}) {
  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const close = () => setMode(null);
  const expired = daysLeft != null && daysLeft <= 0;

  const editable = reviewed.filter((r) => r.review.editDaysLeft > 0);
  const editDays = Math.max(0, ...editable.map((r) => r.review.editDaysLeft));

  return (
    <div className="order-review-box">
      {reviewed.length > 0 ? (
        <div className="order-review-box__mine">
          <div className="order-review-box__head">
            <span className="order-review-box__title">Đánh giá của bạn</span>
            {editable.length ? (
              <button type="button" className="order-review__edit" onClick={() => setMode("edit")}>
                <Pencil size={12} /> Sửa ({editDays} ngày)
              </button>
            ) : null}
          </div>
          {reviewed.map(({ item, review }) => (
            <div key={review.id} className="order-review-box__entry">
              <div className="order-review-box__entry-head">
                <span className="order-review-box__product">{item.name}</span>
                <Stars value={review.rating} size={14} />
                <span className={`order-review__status ${review.status === "approved" ? "is-approved" : ""}`}>
                  {review.status === "approved" ? "Đã đăng" : "Đang chờ duyệt"}
                </span>
              </div>
              {review.body ? <p className="order-review-box__body">{review.body}</p> : null}
              {review.reply ? (
                <div className="order-review-box__reply">
                  <strong>Phản hồi từ Lumi Beauty:</strong> {review.reply}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {pendingItems.length > 0 && !expired ? (
        <div className="order-review-cta">
          {daysLeft != null ? <span className="order-review-cta__hint">Còn {daysLeft} ngày để đánh giá</span> : null}
          <button type="button" className="order-review-cta__btn" onClick={() => setMode("new")}>
            <Star size={16} /> Đánh giá
          </button>
        </div>
      ) : null}

      {pendingItems.length > 0 && expired && reviewed.length === 0 ? (
        <p className="order-review__expired">Đã hết hạn đánh giá ({REVIEW_WINDOW_DAYS} ngày sau khi nhận hàng).</p>
      ) : null}

      {mode === "new" ? (
        <ReviewModal
          entries={pendingItems.map((item) => ({ key: item.productId, item, rating: 0, body: "" }))}
          editing={false}
          onClose={close}
        />
      ) : null}
      {mode === "edit" ? (
        <ReviewModal
          entries={editable.map(({ item, review }) => ({
            key: review.id,
            item,
            rating: review.rating,
            body: review.body ?? "",
          }))}
          editing
          onClose={close}
        />
      ) : null}
    </div>
  );
}
