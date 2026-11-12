// Xác định loại da từ bảng câu hỏi (cách các chuyên viên tư vấn da thường dùng).
// Câu hỏi hiển thị ở frontend/src/app/skin-analysis/page.tsx (SKIN_QUIZ) — id phải khớp.

import type { SkinClass } from "./skinModelService";

export type QuizAnswers = Partial<Record<"afterWash" | "midday" | "pores" | "flaking" | "sensitivity", string>>;

type Scores = Record<SkinClass, number>;
const zero = (): Scores => ({ combination: 0, dry: 0, normal: 0, oily: 0 });

// Điểm cộng cho từng loại da theo đáp án
const TYPE_SCORING: Record<string, Record<string, Partial<Scores>>> = {
  afterWash: { tight: { dry: 2 }, comfortable: { normal: 2 }, tzone: { combination: 2 }, oily: { oily: 2 } },
  midday: { matte: { dry: 2 }, slight: { normal: 2 }, tzone: { combination: 2 }, shiny: { oily: 2 } },
  pores: { small: { dry: 2 }, visible: { normal: 2 }, tzone: { combination: 2 }, large: { oily: 2 } },
  flaking: { often: { dry: 2 }, seasonal: { dry: 1, normal: 1 }, cheeks: { combination: 2 }, never: { oily: 1, normal: 1 } },
};

const SENSITIVITY_LEVEL: Record<string, number> = { often: 80, sometimes: 50, rarely: 20 };

export interface QuizResult {
  skinType: SkinClass;
  sensitive: boolean;
  sensitivityLevel: number; // 0-100
  scores: Scores;
  confidence: number; // tỉ lệ điểm của loại da thắng
}

export function isQuizComplete(answers?: QuizAnswers | null): answers is QuizAnswers {
  return !!answers && ["afterWash", "midday", "pores", "flaking"].some((k) => !!(answers as any)[k]);
}

export function scoreQuiz(answers: QuizAnswers): QuizResult {
  const scores = zero();
  for (const [question, table] of Object.entries(TYPE_SCORING)) {
    const add = table[(answers as any)[question]] || {};
    for (const [cls, pts] of Object.entries(add)) scores[cls as SkinClass] += pts as number;
  }

  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const best = Math.max(...Object.values(scores));
  const leaders = (Object.keys(scores) as SkinClass[]).filter((c) => scores[c] === best);
  // Hòa điểm -> ưu tiên câu "giữa trưa" (dấu hiệu rõ nhất), sau đó "sau khi rửa mặt"
  const tieBreak = [TYPE_SCORING.midday[answers.midday!], TYPE_SCORING.afterWash[answers.afterWash!]]
    .map((t) => t && (Object.keys(t)[0] as SkinClass))
    .find((c) => c && leaders.includes(c));
  const skinType = tieBreak || leaders[0];

  const sensitivityLevel = SENSITIVITY_LEVEL[answers.sensitivity || ""] ?? 30;
  return {
    skinType,
    sensitive: answers.sensitivity === "often",
    sensitivityLevel,
    scores,
    confidence: Math.round((scores[skinType] / total) * 100) / 100,
  };
}

// Phân phối xác suất theo điểm câu hỏi (dùng để ước lượng độ ẩm / độ dầu)
export function quizProbabilities(result: QuizResult): Scores {
  const total = Object.values(result.scores).reduce((a, b) => a + b, 0) || 1;
  const p = zero();
  for (const c of Object.keys(p) as SkinClass[]) p[c] = result.scores[c] / total;
  return p;
}
