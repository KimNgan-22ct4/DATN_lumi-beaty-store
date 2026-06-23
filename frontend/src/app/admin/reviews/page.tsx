import { prisma } from "@/lib/prisma";
import { Clock, CheckCircle, XCircle } from "lucide-react";
import { AdminReviewList } from "@/components/admin/admin-review-list";

async function getReviews() {
  return prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      product: { select: { name: true, slug: true } },
    },
  });
}


export const metadata = { title: "Đánh giá — Admin | Lumi Beauty" };
export default async function AdminReviewsPage() {
  const reviews = await getReviews();
  const pending = reviews.filter((r) => r.status === "pending");
  const approved = reviews.filter((r) => r.status === "approved");
  const rejected = reviews.filter((r) => r.status === "rejected");

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tiep thi</span>
        <h1 className="section-title">Đánh giá sản phẩm</h1>
      </section>

      {/* Summary */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--pending">
            <Clock size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Chờ duyệt</span>
            <span className="admin-stat-card__value">{pending.length}</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--approved">
            <CheckCircle size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Đã duyệt</span>
            <span className="admin-stat-card__value">{approved.length}</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--rejected">
            <XCircle size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Từ chối</span>
            <span className="admin-stat-card__value">{rejected.length}</span>
          </div>
        </div>
      </div>

      {pending.length > 0 && (
        <section>
          <h2 className="panel-title">Đánh giá chờ duyệt ({pending.length})</h2>
          <AdminReviewList reviews={pending as Parameters<typeof AdminReviewList>[0]["reviews"]} />
        </section>
      )}

      <section>
        <h2 className="panel-title">Tất cả đánh giá ({reviews.length})</h2>
        <AdminReviewList reviews={reviews as Parameters<typeof AdminReviewList>[0]["reviews"]} />
      </section>
    </div>
  );
}

