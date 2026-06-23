import { AdminCouponForm } from "@/components/admin/admin-coupon-form";

export const metadata = { title: "Tạo mã giảm giá — Lumi Admin" };

export default function AdminCouponNewPage() {
  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tiep thi</span>
        <h1 className="section-title">Tạo mã giảm giá mới</h1>
      </section>

      <AdminCouponForm mode="create" />
    </div>
  );
}

