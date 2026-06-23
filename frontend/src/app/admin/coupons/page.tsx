import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCompactDate, formatCurrency } from "@/lib/utils";


export const metadata = { title: "Mã giảm giá — Admin | Lumi Beauty" };
export default async function AdminCouponsPage() {
  const coupons = await prisma.coupon.findMany({
    orderBy: { id: "desc" },
  });

  return (
    <div className="grid gap-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <span className="marketing-text">Tiep thi</span>
          <h1 className="section-title">Mã giảm giá</h1>
        </div>
        <div className="flex gap-3">
          <Link href="/shop" className="btn-secondary">
            Xem storefront
          </Link>
          <Link href="/admin/coupons/new" className="btn-primary">
            + Tạo mã mới
          </Link>
        </div>
      </section>

      {coupons.length === 0 ? (
        <div className="panel" style={{ padding: "3rem", textAlign: "center", color: "var(--muted, #888)" }}>
          Chưa có mã giảm giá nào.{" "}
          <Link href="/admin/coupons/new" className="underline">Tạo mã đầu tiên.</Link>
        </div>
      ) : (
        <div className="panel overflow-hidden">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Loại</th>
                <th>Giá trị</th>
                <th>Đơn tối thiểu</th>
                <th>Hiệu lực</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((coupon) => (
                <tr key={coupon.id.toString()}>
                  <td>
                    <span className="font-mono font-bold text-sm">{coupon.code}</span>
                  </td>
                  <td className="text-sm">{coupon.name ?? "—"}</td>
                  <td>
                    <span className="badge">
                      {coupon.type === "fixed" ? "Cố định" : "Phần trăm"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {coupon.type === "percent"
                      ? `${(Number(coupon.value) / 100).toFixed(0)}%`
                      : formatCurrency(coupon.value)}
                  </td>
                  <td className="whitespace-nowrap text-sm text-zinc-500">
                    {coupon.minSubtotal != null
                      ? formatCurrency(coupon.minSubtotal)
                      : "—"}
                  </td>
                  <td className="text-sm text-zinc-500">
                    {coupon.startsAt
                      ? `Từ ${formatCompactDate(coupon.startsAt)}`
                      : ""}
                    {coupon.endsAt
                      ? ` — Đến ${formatCompactDate(coupon.endsAt)}`
                      : " — Không giới hạn"}
                  </td>
                  <td>
                    <span className={`badge ${coupon.isActive ? "badge--green" : "badge--gray"}`}>
                      {coupon.isActive ? "Hoạt động" : "Tắt"}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <Link
                        href={`/admin/coupons/${coupon.id.toString()}`}
                        className="btn-secondary text-sm"
                      >
                        Sửa
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

