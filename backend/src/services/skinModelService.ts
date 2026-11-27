// Client cho ai-service (Python/PyTorch) — model phân loại loại da tự train.
// Service chạy riêng: cd ai-service && .venv/Scripts/python -m uvicorn server:app --port 8000

const SKIN_AI_URL = process.env.SKIN_AI_URL || "http://localhost:8000";

export type SkinClass = "combination" | "dry" | "normal" | "oily";

/** Lỗi có mã HTTP để route /api/skin-analysis trả đúng mã và thông báo cho người dùng (thay vì báo cáo giả). */
export class SkinAnalysisError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "SkinAnalysisError";
  }
}

export interface SkinModelPrediction {
  skinType: SkinClass;
  confidence: number;
  probabilities: Record<SkinClass, number>;
  perImage: Array<Record<SkinClass, number>>;
  // Mức dầu 0 (khô) ... 4 (dầu) từ model v3, học theo nhãn chi tiết ảnh người Việt; null với model cũ
  oilScore?: number | null;
  faceDetected?: boolean[];
  faceCrop?: string | null; // data URL vùng mặt đã cắt (YuNet) của ảnh đầu tiên
  // Chỉ số đo từ ảnh, quy về phân vị 0-100 so với dataset (cao = nhiều hơn)
  measured?: {
    shine: number;
    redness: number;
    roughness: number;
    unevenness: number;
    spots: number;
    measuredImages: number;
  } | null;
  // Model tình trạng da, chấm theo vùng trán / má / cằm (null nếu ai-service chưa có model này)
  conditions?: {
    probabilities: Record<ConditionClass, number>;
    where: Record<ConditionClass, string>;
    regions: Array<{ image: number; region: string; probs: Record<ConditionClass, number> }>;
    model: { arch: string; test_acc?: number; version?: string; redness_threshold?: number };
  } | null;
  model: { arch: string; test_acc?: number; trained_at?: string; version?: string };
}

export type ConditionClass = "acne" | "dark_spots" | "normal" | "redness" | "wrinkles";

type Severity = "Tốt" | "Nhẹ" | "Trung bình" | "Cảnh báo";

export interface MeasuredCondition {
  name: string;
  severity: Severity;
  score: number;
  detail: string;
}

// Điểm tình trạng (cao = tốt) -> mức độ
function severityOf(score: number): Severity {
  if (score >= 75) return "Tốt";
  if (score >= 55) return "Nhẹ";
  if (score >= 35) return "Trung bình";
  return "Cảnh báo";
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Mức dầu 0-4 của model -> % độ dầu 0-100; null nếu model không có đầu ra mức dầu. */
export function oilinessFromScore(oilScore?: number | null): number | null {
  return oilScore == null ? null : clamp(oilScore * 25);
}

/**
 * Tên loại da chi tiết theo thang mức dầu (cùng cách gắn nhãn bộ ảnh người Việt):
 * hỗn hợp -> thiên dầu / thiên khô, thường -> thường / thường đến hỗn hợp thiên dầu nhẹ.
 * Ngưỡng chọn bằng kiểm tra chéo 5 lần trên 141 ảnh người Việt (đúng hướng ~74% với da hỗn hợp, ~81% với da thường).
 */
export function detailedSkinTypeLabel(type: SkinClass, oilScore?: number | null): string {
  if (oilScore == null) return SKIN_CLASS_LABEL[type];
  if (type === "combination") return oilScore >= 2.0 ? "Da hỗn hợp thiên dầu" : "Da hỗn hợp thiên khô";
  if (type === "normal") return oilScore >= 2.3 ? "Da thường đến hỗn hợp thiên dầu nhẹ" : "Da thường";
  return SKIN_CLASS_LABEL[type];
}

/**
 * Chấm điểm cố định: cùng ảnh + cùng câu trả lời -> cùng điểm.
 * typeProbs: phân phối loại da (từ bảng câu hỏi, hoặc từ model nếu không có câu hỏi).
 * selfSensitivity: mức nhạy cảm khách tự khai (0-100), nếu có.
 * Trả về null nếu không đo được ảnh (không đủ vùng da).
 */
// Câu mô tả kết quả model tình trạng da cho một vấn đề
function aiFinding(label: string, p: number, where: string) {
  const pct = Math.round(p * 100);
  if (p >= 0.5) return `AI phát hiện dấu hiệu ${label}, rõ nhất ở vùng ${where} (xác suất ${pct}%).`;
  if (p >= 0.3) return `AI thấy dấu hiệu ${label} nhẹ, có thể có ở vùng ${where} (xác suất ${pct}%).`;
  return `AI không thấy dấu hiệu ${label} rõ ràng (xác suất cao nhất ${pct}%, vùng ${where}).`;
}

/**
 * Quy xác suất đỏ da của model về thang chung (0.5 = "phát hiện") theo ngưỡng riêng của model.
 * Model tình trạng da vn1: kiểm tra chéo trên 139 ảnh người Việt, ngưỡng 0.5 báo nhầm 15/121 ảnh không đỏ da
 * nên chỉ báo "phát hiện" khi xác suất >= 0.7 (báo nhầm còn 6/121). Ngưỡng 0.5 -> giữ nguyên xác suất.
 */
export function calibratedRedness(p: number, threshold = 0.5): number {
  if (threshold <= 0 || threshold >= 1 || threshold === 0.5) return p;
  return p <= threshold ? (p / threshold) * 0.5 : 0.5 + ((p - threshold) / (1 - threshold)) * 0.5;
}

export function assessFromMeasurements(
  measured: SkinModelPrediction["measured"],
  typeProbs: Record<SkinClass, number>,
  selfSensitivity?: number,
  aiConditions?: SkinModelPrediction["conditions"],
  oilScore?: number | null
) {
  const m = measured;
  if (!m) return null;

  // Độ dầu: model v3 chấm mức dầu trực tiếp. Model cũ: số đo độ bóng trên ảnh kết hợp phân phối loại da
  // (trên 141 ảnh người Việt, số đo độ bóng không phân biệt được da dầu / da khô nên chỉ dùng khi không có mức dầu).
  const typeBased = metricsFromProbabilities(typeProbs);
  const modelOil = oilinessFromScore(oilScore);
  const oiliness = modelOil ?? clamp(m.shine * 0.65 + typeBased.oiliness * 0.35);
  const oilDetail = oilScore != null
    ? `AI chấm mức dầu ${oilScore.toFixed(1)}/4 (0 khô · 1 hỗn hợp thiên khô · 2 thường · 3 hỗn hợp thiên dầu · 4 dầu).`
    : `Kết hợp loại da và vùng phản sáng trên ảnh (bóng hơn ${m.shine}% ảnh tham chiếu).`;
  const rawP = aiConditions?.probabilities;
  const p = rawP
    ? { ...rawP, redness: calibratedRedness(rawP.redness, aiConditions?.model?.redness_threshold) }
    : undefined;
  const where = aiConditions?.where;

  // Đỏ da / nhạy cảm: model nhận đỏ da trên ảnh người Việt còn yếu (AUC ~0.55) -> khi khách có trả lời câu hỏi
  // nhạy cảm thì câu trả lời và ảnh mỗi bên 50%; không có câu trả lời thì dùng ảnh.
  const redness = p ? p.redness * 100 : m.redness;
  const sensitivity = selfSensitivity == null ? clamp(redness) : clamp(redness * 0.5 + selfSensitivity * 0.5);

  const metrics = {
    moisture: typeBased.moisture,
    oiliness,
    texture: p
      ? clamp(100 - (m.roughness * 0.5 + Math.max(p.acne, p.wrinkles) * 50))
      : clamp(100 - m.roughness),
    pigmentation: p
      ? clamp(p.dark_spots * 70 + ((m.unevenness + m.spots) / 2) * 0.3)
      : clamp((m.unevenness + m.spots) / 2),
    sensitivity,
  };

  // Điểm tình trạng (cao = tốt) từ xác suất model: p=0 -> 100, p=1 -> 15
  const fromProb = (prob: number) => clamp(100 - prob * 85);

  const conditions: MeasuredCondition[] = (p && where
    ? [
      { name: "Mụn", score: fromProb(p.acne), detail: aiFinding("mụn", p.acne, where.acne) },
      {
        name: "Nám, Đốm Nâu & Sắc Tố",
        score: fromProb(p.dark_spots),
        detail: aiFinding("đốm nâu / sắc tố", p.dark_spots, where.dark_spots),
      },
      { name: "Nếp Nhăn & Lão Hóa", score: fromProb(p.wrinkles), detail: aiFinding("nếp nhăn", p.wrinkles, where.wrinkles) },
      {
        name: "Đỏ Da & Nhạy Cảm",
        score: clamp(100 - sensitivity * 0.85),
        detail: aiFinding("đỏ da", p.redness, where.redness) +
          (selfSensitivity == null ? "" : " Đã kết hợp mức kích ứng bạn chia sẻ."),
      },
      {
        name: "Dầu Thừa & Độ Bóng",
        score: clamp(100 - oiliness * 0.8),
        detail: oilDetail,
      },
      {
        name: "Bề Mặt & Lỗ Chân Lông",
        score: clamp(100 - m.roughness * 0.8),
        detail: `Độ sần bề mặt cao hơn ${m.roughness}% ảnh tham chiếu.`,
      },
    ]
    : [
      {
        name: "Nám & Sắc Tố Da",
        score: clamp(100 - m.unevenness * 0.8),
        detail: `Độ không đều màu da cao hơn ${m.unevenness}% ảnh tham chiếu.`,
      },
      {
        name: "Mụn & Đốm Thâm",
        score: clamp(100 - m.spots * 0.8),
        detail: `Mật độ điểm tối cục bộ (mụn, thâm, đốm nâu) cao hơn ${m.spots}% ảnh tham chiếu.`,
      },
      {
        name: "Bề Mặt & Lỗ Chân Lông",
        score: clamp(100 - m.roughness * 0.8),
        detail: `Độ sần bề mặt cao hơn ${m.roughness}% ảnh tham chiếu.`,
      },
      {
        name: "Dầu Thừa & Độ Bóng",
        score: clamp(100 - oiliness * 0.8),
        detail: oilDetail,
      },
      {
        name: "Độ Đỏ & Nhạy Cảm",
        score: clamp(100 - sensitivity * 0.8),
        detail: selfSensitivity == null
          ? `Sắc đỏ trên da cao hơn ${m.redness}% ảnh tham chiếu.`
          : `Kết hợp mức kích ứng bạn chia sẻ và sắc đỏ trên ảnh (đỏ hơn ${m.redness}% ảnh tham chiếu).`,
      },
    ]
  ).map((c) => ({ ...c, severity: severityOf(c.score) }));

  // Điểm tổng = trung bình có trọng số: mục do model AI đánh giá nặng hơn mục chỉ đo bằng thuật toán
  const WEIGHT: Record<string, number> = {
    "Mụn": 1.4,
    "Nám, Đốm Nâu & Sắc Tố": 1.2,
    "Nếp Nhăn & Lão Hóa": 1.0,
    "Đỏ Da & Nhạy Cảm": 1.0,
    "Dầu Thừa & Độ Bóng": 0.7,
    "Bề Mặt & Lỗ Chân Lông": 0.6,
  };
  const totalW = conditions.reduce((s, c) => s + (WEIGHT[c.name] ?? 1), 0);
  const overallScore = clamp(conditions.reduce((s, c) => s + c.score * (WEIGHT[c.name] ?? 1), 0) / totalW);
  return { metrics, conditions, overallScore };
}

/**
 * Tuổi da = tuổi nhìn từ ảnh + phần CỘNG THÊM do dấu hiệu lão hóa đo được (không bao giờ trừ,
 * nên tuổi da không thấp hơn tuổi nhìn từ ảnh). Phần cộng tối đa 12 năm:
 *   nếp nhăn (model AI)       tối đa +WRINKLE_MAX_YEARS (chỉ tính phần xác suất vượt 25%)
 *   đốm nâu / sắc tố (AI)     tối đa +SPOTS_MAX_YEARS   (chỉ khi tuổi nhìn từ ảnh >= 30: nám, đồi mồi; ở người trẻ
 *                                                      đốm sắc tố thường là tàn nhang, không phải lão hóa)
 *   da sần rõ rệt             tối đa +1 năm   (chỉ khi thuộc 25% ảnh sần nhất)
 *
 * Hệ số đo ngày 07/11/2026 trên 139 ảnh người Việt có tuổi thật, model tình trạng da vn1 (điểm ngoài-fold):
 *   cộng như cũ (nếp nhăn tối đa 9, đốm 4 năm): sai TB 5,6 năm, lệch +2,1 (người 18-24 tuổi bị cộng +6,6)
 *   giảm còn 1/4 (2,25 và 1 năm), chọn bằng kiểm tra chéo 5 phần: sai TB 5,0 năm, lệch -0,6.
 * Sai số chủ yếu do tuổi Gemini nhìn từ ảnh (sai TB 5,1 năm), xem estimateApparentAge.
 */
const WRINKLE_MAX_YEARS = 2.25;
const SPOTS_MAX_YEARS = 1;
export function estimateSkinAge(
  apparentAge: number,
  measured: SkinModelPrediction["measured"],
  aiConditions?: SkinModelPrediction["conditions"]
) {
  const p = aiConditions?.probabilities;
  const factors: string[] = [];
  const names: string[] = []; // tên dấu hiệu (không kèm số) để hiển thị gọn cho khách
  let adj = 0;

  // Chỉ phần xác suất vượt 25% (có dấu hiệu thật) mới cộng tuổi; dưới mức đó model đánh giá "Tốt"
  const excess = (x: number) => Math.max(0, x - 0.25) / 0.75;
  if (p) {
    const w = excess(p.wrinkles) * WRINKLE_MAX_YEARS;
    adj += w;
    if (w >= 0.2) { factors.push(`nếp nhăn (+${w.toFixed(1)} năm)`); names.push("nếp nhăn"); }
    if (apparentAge >= 30) {
      const d = excess(p.dark_spots) * SPOTS_MAX_YEARS;
      adj += d;
      if (d >= 0.2) { factors.push(`đốm nâu / sắc tố (+${d.toFixed(1)} năm)`); names.push("đốm nâu / sắc tố"); }
    }
  }
  if (measured && measured.roughness > 75) {
    // roughness là phân vị 0-100 so với dataset; chỉ tính khi thuộc 25% ảnh sần nhất
    const r = ((measured.roughness - 75) / 25) * 1;
    adj += r;
    if (r >= 0.2) { factors.push(`bề mặt da sần rõ (+${r.toFixed(1)} năm)`); names.push("bề mặt da sần"); }
  }

  adj = Math.min(12, adj);
  const base = Math.round(apparentAge);
  const skinAge = Math.max(base, Math.round(apparentAge + adj));
  const diff = skinAge - base;
  const detail =
    `Tuổi nhìn từ ảnh khoảng ${base}. ` +
    (diff === 0
      ? "Không thấy dấu hiệu lão hóa sớm nên tuổi da tương đương."
      : `Da già hơn ${diff} năm do ${factors.join(", ")}.`);
  // Câu ngắn cho khách: chỉ khi tuổi da thật sự bị cộng (sau làm tròn), số năm khớp đúng phần chênh đã hiển thị
  const reason = diff > 0 && names.length ? `+${diff} năm do có dấu hiệu ${names.join(", ")}` : null;
  return { skinAge, apparentAge: base, diff, detail, reason };
}

export const SKIN_CLASS_LABEL: Record<SkinClass, string> = {
  combination: "Da hỗn hợp",
  dry: "Da khô",
  normal: "Da thường",
  oily: "Da dầu",
};

// Gọi model; trả về null nếu service chưa chạy để luồng soi da vẫn hoạt động.
// Service AI vừa khởi động (đang nạp model / CUDA) hay trả lời chậm ở lượt đầu: thử lại 1 lần, chờ lâu hơn,
// thay vì trả null ngay (null -> báo cáo mất phần đo của model, chỉ còn phần Gemini tự nhận xét).
export async function predictSkinType(images: string[]): Promise<SkinModelPrediction | null> {
  if (!images.length) return null;
  const first = await predictOnce(images, 15000);
  if (first !== RETRY) return first;
  console.warn("[SkinAI] Chưa nhận được kết quả, thử lại sau 2 giây...");
  await new Promise((r) => setTimeout(r, 2000));
  const second = await predictOnce(images, 25000);
  return second === RETRY ? null : second;
}

const RETRY = Symbol("retry");

async function predictOnce(images: string[], timeoutMs: number): Promise<SkinModelPrediction | null | typeof RETRY> {
  try {
    const res = await fetch(`${SKIN_AI_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: images.slice(0, 3) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = await res.text();
      console.error(`[SkinAI] /predict lỗi ${res.status}: ${detail}`);
      // 400 = ai-service không đọc được ảnh (hỏng, HEIC của iPhone...) -> báo người dùng đổi ảnh,
      // không để luồng chạy tiếp ra báo cáo không dựa trên ảnh
      if (res.status === 400) {
        throw new SkinAnalysisError(
          400,
          "Không đọc được ảnh. Ảnh có thể bị hỏng hoặc ở định dạng chưa hỗ trợ (ví dụ HEIC của iPhone). Vui lòng dùng ảnh JPG hoặc PNG."
        );
      }
      return res.status >= 500 ? RETRY : null;
    }
    return (await res.json()) as SkinModelPrediction;
  } catch (err: any) {
    if (err instanceof SkinAnalysisError) throw err;
    console.warn(`[SkinAI] Không kết nối được ${SKIN_AI_URL}: ${err?.message || err}`);
    return RETRY; // chưa chạy / quá hạn -> thử lại
  }
}

// Ước lượng độ dầu / độ ẩm từ xác suất từng loại da (0-100).
export function metricsFromProbabilities(p: Record<SkinClass, number>) {
  const oiliness = p.oily * 85 + p.combination * 62 + p.normal * 40 + p.dry * 15;
  const moisture = p.dry * 30 + p.combination * 55 + p.normal * 75 + p.oily * 60;
  return { oiliness: Math.round(oiliness), moisture: Math.round(moisture) };
}

/**
 * Kết hợp phân loại loại da: CHỦ YẾU từ hình ảnh (model AI + độ bóng/độ sần đo trực tiếp trên ảnh chiếm 75%),
 * câu trả lời của người dùng chỉ đóng vai trò bổ trợ nhỏ (25%).
 */
export function combineSkinTypeProbabilities(
  prediction: SkinModelPrediction | null,
  quizProbs?: Record<SkinClass, number> | null
): {
  skinType: SkinClass | null;
  probabilities: Record<SkinClass, number> | null;
  source: "model" | "quiz" | "gemini";
} {
  const classes: SkinClass[] = ["combination", "dry", "normal", "oily"];

  if (prediction) {
    let imageProbs: Record<SkinClass, number> = { ...prediction.probabilities };

    // Kết hợp thêm tín hiệu đo bề mặt trực tiếp từ ảnh (shine & roughness) — chỉ với model cũ.
    // Model v3 (có oilScore) đã học độ dầu từ ảnh người Việt; số đo độ bóng trên 141 ảnh người Việt
    // không phân biệt được da dầu / da khô (da dầu đo được 46, da khô 52.9) nên không trộn thêm.
    if (prediction.measured && prediction.oilScore == null) {
      const s = prediction.measured.shine / 100; // 0..1
      const r = prediction.measured.roughness / 100; // 0..1
      const rawSurface: Record<SkinClass, number> = {
        oily: Math.max(0.05, Math.pow(s, 1.3)),
        combination: Math.max(0.05, 1 - Math.abs(s - 0.58) * 1.8),
        normal: Math.max(0.05, (1 - Math.abs(s - 0.42) * 2.0) * (1 - r * 0.4)),
        dry: Math.max(0.05, (1 - s) * (0.6 + r * 0.4)),
      };
      const sumSurface = classes.reduce((acc, c) => acc + rawSurface[c], 0) || 1;
      for (const c of classes) {
        const surfaceP = rawSurface[c] / sumSurface;
        imageProbs[c] = prediction.probabilities[c] * 0.7 + surfaceP * 0.3;
      }
    }

    // Ảnh chiếm 75% trọng số quyết định, câu trả lời chỉ chiếm 25% bổ trợ
    const finalProbs: Record<SkinClass, number> = { combination: 0, dry: 0, normal: 0, oily: 0 };
    const imageWeight = quizProbs ? 0.75 : 1.0;
    const quizWeight = quizProbs ? 0.25 : 0.0;

    let total = 0;
    for (const c of classes) {
      finalProbs[c] = imageProbs[c] * imageWeight + (quizProbs ? quizProbs[c] * quizWeight : 0);
      total += finalProbs[c];
    }
    for (const c of classes) {
      finalProbs[c] = Math.round((finalProbs[c] / (total || 1)) * 10000) / 10000;
    }

    const best = classes.reduce((a, b) => (finalProbs[b] > finalProbs[a] ? b : a), classes[0]);
    return { skinType: best, probabilities: finalProbs, source: "model" };
  }

  if (quizProbs) {
    const best = classes.reduce((a, b) => (quizProbs[b] > quizProbs[a] ? b : a), classes[0]);
    return { skinType: best, probabilities: quizProbs, source: "quiz" };
  }

  return { skinType: null, probabilities: null, source: "gemini" };
}

interface SkinTypeProfile {
  detail: string;
  concerns: string[];
  searchKeywords: string[];
  summary: string;
  routine: { morning: string[]; evening: string[] };
  texture: number;
  sensitivity: number;
}

// Nội dung báo cáo mặc định theo loại da, dùng khi Gemini không khả dụng.
export const SKIN_TYPE_PROFILE: Record<SkinClass, SkinTypeProfile> = {
  oily: {
    detail: "Da tiết nhiều bã nhờn trên toàn khuôn mặt, đặc biệt vùng chữ T; bề mặt da dễ bóng sau vài giờ.",
    concerns: ["Bóng dầu", "Lỗ chân lông to", "Dễ nổi mụn"],
    searchKeywords: ["sữa rửa mặt", "toner", "kiềm dầu"],
    summary: "Làn da của bạn thuộc nhóm da dầu. Ưu tiên làm sạch dịu nhẹ, kiểm soát bã nhờn bằng BHA/Niacinamide và dưỡng ẩm dạng gel mỏng nhẹ để da không tiết dầu bù.",
    routine: {
      morning: ["Bước 1: Sữa rửa mặt dạng gel kiềm dầu pH 5.5", "Bước 2: Toner BHA/Niacinamide", "Bước 3: Gel dưỡng ẩm không dầu", "Bước 4: Kem chống nắng kiềm dầu SPF50+"],
      evening: ["Bước 1: Tẩy trang dạng nước", "Bước 2: Sữa rửa mặt kiềm dầu", "Bước 3: Serum Niacinamide/BHA", "Bước 4: Gel dưỡng ẩm mỏng nhẹ"],
    },
    texture: 64,
    sensitivity: 38,
  },
  dry: {
    detail: "Da thiếu ẩm và lipid, cảm giác căng sau khi rửa mặt; có thể bong tróc nhẹ ở vùng má.",
    concerns: ["Thiếu ẩm", "Bong tróc", "Nếp nhăn do khô"],
    searchKeywords: ["kem dưỡng", "dưỡng ẩm", "mặt nạ"],
    summary: "Làn da của bạn thuộc nhóm da khô. Tập trung cấp ẩm (Hyaluronic Acid, Glycerin) và khóa ẩm (Ceramide), tránh sữa rửa mặt tạo bọt mạnh.",
    routine: {
      morning: ["Bước 1: Sữa rửa mặt dạng kem dịu nhẹ", "Bước 2: Toner cấp ẩm", "Bước 3: Serum Hyaluronic Acid", "Bước 4: Kem dưỡng + chống nắng SPF50+"],
      evening: ["Bước 1: Tẩy trang dạng dầu/sữa", "Bước 2: Sữa rửa mặt dịu nhẹ", "Bước 3: Serum phục hồi", "Bước 4: Kem dưỡng Ceramide khóa ẩm"],
    },
    texture: 66,
    sensitivity: 52,
  },
  combination: {
    detail: "Vùng chữ T (trán, mũi, cằm) tiết dầu trong khi hai bên má khô hoặc bình thường.",
    concerns: ["Dầu vùng chữ T", "Má thiếu ẩm", "Lỗ chân lông cánh mũi"],
    searchKeywords: ["toner", "serum", "dưỡng ẩm"],
    summary: "Làn da của bạn thuộc nhóm da hỗn hợp. Nên cân bằng: kiểm soát dầu ở vùng chữ T và cấp ẩm cho vùng má, ưu tiên sản phẩm kết cấu nhẹ.",
    routine: {
      morning: ["Bước 1: Sữa rửa mặt dịu nhẹ pH 5.5", "Bước 2: Toner cân bằng", "Bước 3: Serum Niacinamide", "Bước 4: Kem chống nắng SPF50+"],
      evening: ["Bước 1: Tẩy trang dạng nước", "Bước 2: Sữa rửa mặt dịu nhẹ", "Bước 3: Serum cấp ẩm", "Bước 4: Kem dưỡng dạng gel-cream"],
    },
    texture: 70,
    sensitivity: 42,
  },
  normal: {
    detail: "Độ ẩm và dầu cân bằng, bề mặt da tương đối mịn, ít khuyết điểm.",
    concerns: ["Duy trì độ ẩm", "Phòng ngừa lão hóa", "Bảo vệ khỏi tia UV"],
    searchKeywords: ["chống nắng", "serum", "dưỡng ẩm"],
    summary: "Làn da của bạn thuộc nhóm da thường, khá cân bằng. Duy trì chu trình cơ bản: làm sạch, dưỡng ẩm, chống nắng và bổ sung chống oxy hóa.",
    routine: {
      morning: ["Bước 1: Sữa rửa mặt dịu nhẹ", "Bước 2: Toner", "Bước 3: Serum Vitamin C", "Bước 4: Kem chống nắng SPF50+"],
      evening: ["Bước 1: Tẩy trang", "Bước 2: Sữa rửa mặt", "Bước 3: Serum chống lão hóa", "Bước 4: Kem dưỡng ẩm"],
    },
    texture: 80,
    sensitivity: 30,
  },
};
