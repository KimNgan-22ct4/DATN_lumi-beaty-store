"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { STAR_LABELS } from "@/lib/reviews-shared";

export function StarPicker({
  value,
  onChange,
  size = 28,
}: {
  value: number;
  onChange: (v: number) => void;
  size?: number;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="star-picker" aria-label="Chọn số sao" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          className={`star-picker__star ${shown >= s ? "star-picker__star--filled" : ""}`}
          onClick={() => onChange(s)}
          onMouseEnter={() => setHover(s)}
          aria-label={`${s} sao – ${STAR_LABELS[s]}`}
          aria-pressed={value === s}
        >
          <Star size={size} strokeWidth={1.5} />
        </button>
      ))}
      <span className="star-picker__label">{shown ? STAR_LABELS[shown] : "Chọn số sao"}</span>
    </div>
  );
}
