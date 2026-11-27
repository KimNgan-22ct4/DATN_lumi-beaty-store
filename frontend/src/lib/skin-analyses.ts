import { prisma } from "@/lib/prisma";

/** Phần báo cáo phân tích da cần lưu (khớp kết quả backend trả về cho trang /skin-analysis) */
export type SkinReportToSave = {
  skinType?: string;
  skinTypeSource?: string;
  overallScore?: number | null;
  skinAge?: number | null;
  metrics?: Record<string, number>;
  conditions?: Array<{ name: string; severity: string; score: number }>;
  summary?: string;
  aiAvailable?: boolean;
  recommendedProducts?: Array<{ id: string | number }>;
};

/** Tình trạng cần chú ý: bỏ mục "Tốt", xếp từ điểm thấp (nặng) tới cao */
export function concernsOf(conditions: SkinReportToSave["conditions"]) {
  return [...(conditions ?? [])]
    .filter((c) => c.severity !== "Tốt")
    .sort((a, b) => a.score - b.score)
    .map((c) => c.name);
}

const toInt = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

/**
 * Lưu kết quả một lần phân tích da. Không lưu ảnh khuôn mặt, chỉ lưu kết quả.
 * Lỗi khi lưu không được làm hỏng kết quả trả cho khách, nên hàm tự bắt lỗi và trả null.
 */
export async function saveSkinAnalysis(input: {
  report: SkinReportToSave;
  userId: bigint | null;
  guestToken: string | null;
  quizAnswers?: unknown;
  imageCount: number;
}) {
  const { report } = input;
  if (!report?.skinType) return null;
  try {
    const row = await prisma.skinAnalysis.create({
      data: {
        userId: input.userId,
        guestToken: input.userId ? null : input.guestToken,
        skinType: String(report.skinType).slice(0, 120),
        skinTypeSource: report.skinTypeSource ? String(report.skinTypeSource).slice(0, 20) : null,
        overallScore: toInt(report.overallScore),
        skinAge: toInt(report.skinAge),
        metrics: report.metrics ?? {},
        conditions: (report.conditions ?? []).map((c) => ({ name: c.name, severity: c.severity, score: c.score })),
        concerns: concernsOf(report.conditions),
        summary: report.summary ? String(report.summary).slice(0, 4000) : null,
        quizAnswers: input.quizAnswers && typeof input.quizAnswers === "object" ? input.quizAnswers : undefined,
        recommendedProductIds: (report.recommendedProducts ?? []).map((p) => String(p.id)),
        imageCount: input.imageCount,
        aiAvailable: report.aiAvailable !== false,
      },
    });
    return row.id;
  } catch (err) {
    console.error("[skin-analysis] Không lưu được kết quả phân tích:", err);
    return null;
  }
}
