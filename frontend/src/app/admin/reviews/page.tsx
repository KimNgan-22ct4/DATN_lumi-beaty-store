import { prisma } from "@/lib/prisma";
import { Clock, CheckCircle, XCircle } from "lucide-react";
import { AdminReviewList } from "@/components/admin/admin-review-list";
import { groupReviews } from "@/lib/reviews-shared";

async function getReviews() {
  return prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      product: {
        select: {
          name: true,
          slug: true,
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { path: true } },
        },
      },
    },
  });
}


export const metadata = { title: "Quản lý đánh giá — Admin | Lumi Beauty" };
export default async function AdminReviewsPage() {
  const reviews = await getReviews();
  const pending = reviews.filter((r) => r.status === "pending");
  const groups = groupReviews(reviews);
  const unreplied = groups.filter((g) => !g[0].reply && g[0].status !== "rejected");
  const approved = groups.filter((g) => g[0].status === "approved");
  const rejected = groups.filter((g) => g[0].status === "rejected");

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Quản lý</span>
        <h1 className="section-title">Đánh giá</h1>
      </section>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--pending">
            <Clock size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Chưa phản hồi</span>
            <span className="admin-stat-card__value">{unreplied.length}</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--approved">
            <CheckCircle size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Đang hiển thị</span>
            <span className="admin-stat-card__value">{approved.length}</span>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-card__icon admin-stat-card__icon--rejected">
            <XCircle size={22} />
          </div>
          <div className="admin-stat-card__info">
            <span className="admin-stat-card__label">Đã ẩn</span>
            <span className="admin-stat-card__value">{rejected.length}</span>
          </div>
        </div>
      </div>

      {pending.length > 0 && (
        <section>
          <h2 className="panel-title">Đánh giá chờ duyệt ({groupReviews(pending).length})</h2>
          <AdminReviewList reviews={pending as Parameters<typeof AdminReviewList>[0]["reviews"]} />
        </section>
      )}

      <section>
        {pending.length > 0 && <h2 className="panel-title">Tất cả đánh giá ({groups.length})</h2>}
        <AdminReviewList reviews={reviews as Parameters<typeof AdminReviewList>[0]["reviews"]} />
      </section>
    </div>
  );
}

