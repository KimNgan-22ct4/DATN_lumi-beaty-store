import { AdminBannerForm } from "@/components/admin/admin-banner-form";

export const metadata = { title: "Tạo banner — Lumi Admin" };

export default function AdminBannerNewPage() {
  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tiep thi</span>
        <h1 className="section-title">Tạo banner mới</h1>
      </section>

      <div className="panel">
        <AdminBannerForm mode="create" />
      </div>
    </div>
  );
}

