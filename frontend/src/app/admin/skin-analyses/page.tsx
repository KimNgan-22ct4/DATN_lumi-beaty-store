import { prisma } from "@/lib/prisma";

export const metadata = { title: "Phân tích da — Admin | Lumi Beauty" };

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(value);
}

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** Mốc thời gian cách đây n ngày (trang này render trên máy chủ mỗi lần mở) */
function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

export default async function AdminSkinAnalysesPage() {
  const since30 = daysAgo(30);
  const [total, last30, avg, byType, recent, concernRows] = await Promise.all([
    prisma.skinAnalysis.count(),
    prisma.skinAnalysis.count({ where: { createdAt: { gte: since30 } } }),
    prisma.skinAnalysis.aggregate({ _avg: { overallScore: true, skinAge: true } }),
    prisma.skinAnalysis.groupBy({ by: ["skinType"], _count: { _all: true }, orderBy: { _count: { skinType: "desc" } } }),
    prisma.skinAnalysis.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.skinAnalysis.findMany({ orderBy: { createdAt: "desc" }, take: 1000, select: { concerns: true } }),
  ]);

  // Tình trạng da hay gặp: đếm số lần mỗi tình trạng nằm trong danh sách "cần chú ý"
  const concernCount = new Map<string, number>();
  for (const r of concernRows) {
    for (const c of Array.isArray(r.concerns) ? (r.concerns as string[]) : []) {
      concernCount.set(c, (concernCount.get(c) ?? 0) + 1);
    }
  }
  const topConcerns = [...concernCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  const stats = [
    { label: "Tổng số lần phân tích", value: total.toLocaleString("vi-VN") },
    { label: "Trong 30 ngày qua", value: last30.toLocaleString("vi-VN") },
    { label: "Điểm da trung bình", value: avg._avg.overallScore != null ? `${Math.round(avg._avg.overallScore)}/100` : "-" },
    { label: "Tuổi da trung bình", value: avg._avg.skinAge != null ? String(Math.round(avg._avg.skinAge)) : "-" },
  ];

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tư vấn AI</span>
        <h1 className="section-title">Phân tích da</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Kết quả các lần khách phân tích tình trạng da. Hệ thống chỉ lưu kết quả, không lưu ảnh khuôn mặt.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="panel grid gap-2 p-5">
            <span className="marketing-text">{s.label}</span>
            <strong className="text-3xl font-black tracking-[-0.04em]">{s.value}</strong>
          </div>
        ))}
      </div>

      {total > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel grid gap-3 p-6">
            <h2 className="text-lg font-black uppercase tracking-[-0.03em]">Tỉ lệ loại da</h2>
            {byType.map((t) => (
              <div key={t.skinType} className="grid gap-1">
                <div className="flex justify-between text-sm">
                  <span>{t.skinType}</span>
                  <span className="text-zinc-500">{t._count._all} lần · {pct(t._count._all, total)}%</span>
                </div>
                <div className="h-2 rounded bg-zinc-100">
                  <div className="h-2 rounded bg-rose-400" style={{ width: `${pct(t._count._all, total)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="panel grid gap-3 p-6">
            <h2 className="text-lg font-black uppercase tracking-[-0.03em]">Tình trạng da hay gặp</h2>
            {topConcerns.length === 0 ? (
              <p className="text-sm text-zinc-500">Chưa có tình trạng cần chú ý.</p>
            ) : (
              topConcerns.map(([name, n]) => (
                <div key={name} className="grid gap-1">
                  <div className="flex justify-between text-sm">
                    <span>{name}</span>
                    <span className="text-zinc-500">{n} lần · {pct(n, concernRows.length)}%</span>
                  </div>
                  <div className="h-2 rounded bg-zinc-100">
                    <div className="h-2 rounded bg-amber-400" style={{ width: `${pct(n, concernRows.length)}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {recent.length === 0 ? (
        <div className="panel p-6 text-sm text-zinc-500">Chưa có lần phân tích da nào.</div>
      ) : (
        <div className="panel overflow-hidden">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Khách</th>
                <th>Loại da</th>
                <th>Điểm</th>
                <th>Tuổi da</th>
                <th>Cần chú ý</th>
                <th>Số ảnh</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((a) => (
                <tr key={a.id.toString()}>
                  <td className="whitespace-nowrap">{formatDateTime(a.createdAt)}</td>
                  <td>{a.user ? a.user.name : <span className="text-zinc-400">Khách vãng lai</span>}</td>
                  <td>{a.skinType}</td>
                  <td>{a.overallScore ?? "-"}</td>
                  <td>{a.skinAge ?? "-"}</td>
                  <td className="max-w-[320px] text-sm text-zinc-700">
                    {(Array.isArray(a.concerns) ? (a.concerns as string[]) : []).slice(0, 3).join(", ") || "-"}
                  </td>
                  <td>{a.imageCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
