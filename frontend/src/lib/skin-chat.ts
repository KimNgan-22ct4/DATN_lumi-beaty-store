/**
 * Chuyển kết quả phân tích tình trạng da sang chatbox.
 * Trang /skin-analysis phát sự kiện SKIN_CHAT_EVENT kèm tóm tắt kết quả; khung chat nhận, lưu lại
 * và gửi kèm tóm tắt này trong mỗi câu hỏi để Lumi AI tư vấn theo đúng làn da của khách.
 */

export type SkinChatProfile = {
  skinType: string;
  score: number | null;
  /** Tình trạng cần chú ý, xếp từ nặng tới nhẹ (bỏ các mục "Tốt") */
  concerns: string[];
  summary?: string;
  analyzedAt: string;
};

export const SKIN_CHAT_EVENT = "lumi:skin-to-chat";
export const SKIN_CHAT_KEY = "lumi_chat_skin_profile";

type ReportLike = {
  skinType: string;
  overallScore: number | null;
  summary?: string;
  conditions: Array<{ name: string; severity: string; score: number }>;
};

export function buildSkinChatProfile(report: ReportLike): SkinChatProfile {
  const concerns = [...report.conditions]
    .filter((c) => c.severity !== "Tốt")
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((c) => c.name);
  return {
    skinType: report.skinType,
    score: report.overallScore,
    concerns,
    summary: report.summary ? report.summary.slice(0, 400) : undefined,
    analyzedAt: new Date().toISOString(),
  };
}

export function sendSkinProfileToChat(profile: SkinChatProfile) {
  window.dispatchEvent(new CustomEvent<SkinChatProfile>(SKIN_CHAT_EVENT, { detail: profile }));
}

export function loadSkinChatProfile(): SkinChatProfile | null {
  try {
    const raw = localStorage.getItem(SKIN_CHAT_KEY);
    return raw ? (JSON.parse(raw) as SkinChatProfile) : null;
  } catch {
    return null;
  }
}

export function saveSkinChatProfile(profile: SkinChatProfile) {
  try {
    localStorage.setItem(SKIN_CHAT_KEY, JSON.stringify(profile));
  } catch {
    /* localStorage đầy hoặc bị chặn: vẫn dùng được trong phiên hiện tại */
  }
}

/** Câu chào khi khung chat vừa nhận kết quả, kèm các nút hỏi nhanh */
export function skinProfileGreeting(p: SkinChatProfile): { text: string; options: string[] } {
  const parts = [`Mình đã nhận kết quả phân tích da của bạn: **${p.skinType}**`];
  if (p.score != null) parts.push(`điểm da **${p.score}/100**`);
  const concernText = p.concerns.length ? `\nCần chú ý: ${p.concerns.join(", ")}.` : "";
  const options = ["Gợi ý sản phẩm cho da của mình", "Chu trình chăm sóc phù hợp với da mình"];
  if (p.concerns[0]) options.push(`Sản phẩm cho tình trạng ${p.concerns[0].toLowerCase()}`);
  return {
    text: `${parts.join(", ")}.${concernText}\nBạn muốn mình tư vấn gì tiếp? 🌸`,
    options,
  };
}
