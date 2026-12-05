"use client";

import { REVIEW_MAX_LENGTH } from "@/lib/reviews-shared";

export function ReviewTextarea({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
}) {
  const length = value.trim().length;

  return (
    <div className="review-textarea">
      <textarea
        id={id}
        name="body"
        className="review-form__textarea"
        placeholder="Hãy chia sẻ cảm nhận của bạn về sản phẩm này nhé (không bắt buộc)"
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={REVIEW_MAX_LENGTH}
      />
      <span className="review-textarea__count" aria-live="polite">
        {length}/{REVIEW_MAX_LENGTH}
      </span>
    </div>
  );
}
