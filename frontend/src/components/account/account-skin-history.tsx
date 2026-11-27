"use client";

import Link from "next/link";

export type SkinHistoryItem = {
  id: string;
  createdAt: string;
  skinType: string;
  overallScore: number | null;
  skinAge: number | null;
  concerns: string[];
  metrics: Record<string, number>;
};

const METRIC_LABELS: Record<string, string> = {
  moisture: "Độ ẩm",
  oiliness: "Dầu",
  texture: "Bề mặt",
  pigmentation: "Sắc tố",
  sensitivity: "Nhạy cảm",
};

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

/** Lịch sử các lần phân tích tình trạng da của khách, mới nhất trước */
export function AccountSkinHistory({ items }: { items: SkinHistoryItem[] }) {
  if (!items.length) {
    return (
      <div className="account-empty">
        <div className="account-empty__icon" aria-hidden>✨</div>
        <h2 className="account-empty__title">Chưa có lần phân tích da nào</h2>
        <p className="account-empty__sub">Chụp 1-3 ảnh khuôn mặt để nhận báo cáo tình trạng da và sản phẩm phù hợp.</p>
        <Link href="/skin-analysis" className="btn-primary">Phân tích da ngay</Link>
      </div>
    );
  }

  const latest = items[0];
  const previous = items[1];
  const diff = latest.overallScore != null && previous?.overallScore != null
    ? latest.overallScore - previous.overallScore
    : null;

  return (
    <div className="account-orders">
      <div className="account-section-title">Lịch sử phân tích da ({items.length})</div>
      {diff != null ? (
        <p className="mb-3 text-sm text-zinc-600">
          So với lần trước, điểm da của bạn {diff > 0 ? `tăng ${diff}` : diff < 0 ? `giảm ${-diff}` : "không đổi"} điểm.
        </p>
      ) : null}
      <div className="orders-list">
        {items.map((a) => (
          <div key={a.id} className="order-card">
            <div className="order-card__top">
              <div>
                <span className="order-card__number">{a.skinType}</span>
                <span className="order-card__date">{formatDateTime(a.createdAt)}</span>
              </div>
              <span className="order-card__total">
                {a.overallScore != null ? `${a.overallScore}/100` : "Chưa có điểm"}
              </span>
            </div>
            <div className="order-card__bottom" style={{ flexWrap: "wrap", gap: 8 }}>
              <span className="order-card__items">
                {a.skinAge != null ? `Tuổi da ước tính: ${a.skinAge} · ` : ""}
                {a.concerns.length ? `Cần chú ý: ${a.concerns.slice(0, 3).join(", ")}` : "Không có tình trạng đáng lo"}
              </span>
              <span className="order-card__items">
                {Object.entries(METRIC_LABELS)
                  .filter(([k]) => typeof a.metrics?.[k] === "number")
                  .map(([k, label]) => `${label} ${a.metrics[k]}%`)
                  .join(" · ")}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>
        <Link href="/skin-analysis" className="btn-secondary">Phân tích lại</Link>
      </div>
    </div>
  );
}
