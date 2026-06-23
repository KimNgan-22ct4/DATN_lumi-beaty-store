import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminBannerForm, AdminBannerDeleteForm } from "@/components/admin/admin-banner-form";

interface PageProps {
  params: Promise<{ id: string }>;
}

function toDateTimeLocal(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return { title: `Sửa banner #${id} — Lumi Admin` };
}

export default async function AdminBannerEditPage({ params }: PageProps) {
  const { id } = await params;
  const bannerId = BigInt(id);

  const banner = await prisma.banner.findUnique({ where: { id: bannerId } });
  if (!banner) notFound();

  const initialValues = {
    id: banner.id.toString(),
    title: banner.title ?? "",
    subtitle: banner.subtitle ?? "",
    image: banner.image,
    link: banner.link ?? "",
    ctaText: banner.ctaText ?? "",
    location: banner.location,
    sortOrder: String(banner.sortOrder),
    startsAt: toDateTimeLocal(banner.startsAt),
    endsAt: toDateTimeLocal(banner.endsAt),
    isActive: banner.isActive,
  };

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tiếp thị</span>
        <h1 className="section-title">Sửa banner</h1>
      </section>

      <div className="panel">
        <AdminBannerForm mode="edit" initialValues={initialValues} />
      </div>

      <div className="panel danger-zone">
        <h2 className="panel-title">Xóa banner</h2>
        <p className="panel-desc">Banner đã xóa không thể khôi phục.</p>
        <AdminBannerDeleteForm bannerId={banner.id.toString()} />
      </div>
    </div>
  );
}
