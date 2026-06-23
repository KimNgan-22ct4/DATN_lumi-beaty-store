import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { formatCompactDate } from "@/lib/utils";


export const metadata = { title: "Banners — Admin | Lumi Beauty" };
export default async function AdminBannersPage() {
  const banners = await prisma.banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });

  return (
    <div className="grid gap-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <span className="marketing-text">Tiếp thị</span>
          <h1 className="section-title">Banner</h1>
        </div>
        <Link href="/admin/banners/new" className="btn-primary">
          + Tạo banner mới
        </Link>
      </section>

      {banners.length === 0 ? (
        <div className="panel" style={{ padding: "3rem", textAlign: "center", color: "var(--muted, #888)" }}>
          Chưa có banner nào.{" "}
          <Link href="/admin/banners/new" className="underline">Tạo banner đầu tiên.</Link>
        </div>
      ) : (
        <div className="panel overflow-hidden">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 80 }}>Hình</th>
                <th>Tiêu đề</th>
                <th>Vị trí</th>
                <th>Hiệu lực</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {banners.map((banner) => (
                <tr key={banner.id.toString()}>
                  <td>
                    <Image
                      src={banner.image}
                      alt={banner.title ?? ""}
                      width={72}
                      height={40}
                      style={{ objectFit: "cover", borderRadius: 4 }}
                    />
                  </td>
                  <td>
                    <div className="font-semibold">{banner.title ?? "—"}</div>
                    {banner.subtitle && (
                      <div className="text-sm text-zinc-500">{banner.subtitle}</div>
                    )}
                  </td>
                  <td>
                    <span className="badge">{banner.location}</span>
                  </td>
                  <td className="text-sm text-zinc-500">
                    {banner.startsAt ? `Từ ${formatCompactDate(banner.startsAt)}` : ""}
                    {banner.endsAt ? ` — Đến ${formatCompactDate(banner.endsAt)}` : ""}
                    {!banner.startsAt && !banner.endsAt ? "— Không giới hạn" : ""}
                  </td>
                  <td>
                    <span className={`badge ${banner.isActive ? "badge--green" : "badge--gray"}`}>
                      {banner.isActive ? "Hoạt động" : "Tắt"}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/admin/banners/${banner.id.toString()}`}
                      className="btn-secondary text-sm"
                    >
                      Sửa
                    </Link>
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
