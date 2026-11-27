import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "../lib/prisma";
import fs from "fs";
import path from "path";
import {
  predictSkinType,
  metricsFromProbabilities,
  combineSkinTypeProbabilities,
  oilinessFromScore,
  detailedSkinTypeLabel,
  SKIN_CLASS_LABEL,
  SKIN_TYPE_PROFILE,
  assessFromMeasurements,
  estimateSkinAge,
  SkinAnalysisError,
  type SkinClass,
  type SkinModelPrediction,
} from "./skinModelService";
import { isQuizComplete, scoreQuiz, quizProbabilities, type QuizAnswers } from "./skinQuiz";

// Initialize Gemini client if API key is present
const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Chọn model (đo 18/11/2026, gói miễn phí, 10 câu chat trả JSON mỗi model):
//   gemini-3.1-flash-lite   8/10 thành công, trung vị 1,3 s (2 lần 503 quá tải) — trả lời ngang/nhỉnh hơn 2.5
//   gemini-2.5-flash-lite  10/10 thành công, trung vị 1,2 s, không lỗi — NHƯNG gói miễn phí chỉ 20 lần/ngày
//                          (429 "GenerateRequestsPerDayPerProjectPerModel-FreeTier", đo 23/11/2026) -> để cuối
//   gemini-flash-lite-latest (lúc đó = gemini-3.5-flash-lite) 8/10, trung vị 8,6 s, chậm nhất 27 s — dự phòng
// gemini-3.1-flash-lite chạy hết 141 ảnh đo tuổi (23/11/2026) không chạm hạn mức ngày.
// Các bản Pro / Gemini 4 bị chặn ở gói miễn phí (429); các bản Flash 3.x hay 503 vì khách miễn phí bị xếp sau.
// Ghim tên phiên bản cụ thể thay vì "-latest" để Google không tự đổi model phía sau.
// Khi model chính bị 503 "high demand" hoặc chạm trần 429, hệ thống tự động cách ly tạm thời (cooldown)
// và chuyển ngay sang các model dự phòng bên dưới (mỗi model có hạn mức riêng trên Google AI Studio).
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const FALLBACK_MODELS = (
  process.env.GEMINI_FALLBACK_MODEL ||
  // gemini-2.0-flash-lite đã bỏ: Google trả 404 "không còn cấp cho người dùng mới" (log 23/11/2026)
  "gemini-2.5-flash,gemini-flash-lite-latest,gemini-2.5-flash-lite"
)
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);
const MODEL_CHAIN = [...new Set([MODEL_NAME, ...FALLBACK_MODELS])];
// Chat chỉ gọi Gemini 1 bước duy nhất (intent trích xuất local 0ms) -> phản hồi nhanh ~1-2s
const TEXT_TIMEOUT_MS = 7_500;
const IMAGE_TIMEOUT_MS = 22_000;

// Lưu thời điểm (ms) model được phép gọi lại sau khi dính 429 (hết quota ngày/phút) hoặc 503 quá tải
const modelCooldownUntil = new Map<string, number>();

export function isGeminiConfigured(): boolean {
  return genAI !== null && apiKey.trim() !== "";
}

function logGeminiError(action: string, error: any) {
  try {
    const logPath = path.join(__dirname, "../../gemini-errors.log");
    // Tự động dọn file log nếu vượt quá 100KB để không làm đầy ổ cứng
    if (fs.existsSync(logPath) && fs.statSync(logPath).size > 100_000) {
      fs.writeFileSync(logPath, "");
    }
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${action} error: ${error?.message || error}\n`);
  } catch (e) {
    console.error("Failed to write to gemini-errors.log:", e);
  }
}

/**
 * Gọi Gemini với giới hạn thời gian & tự động cách ly tạm thời (cooldown) model đang quá tải / hết quota:
 * - Model báo hết quota ngày (PerDay) -> tạm ngưng 30 phút để không làm chậm các request sau.
 * - Model báo hết quota phút (429) hoặc quá tải (503 high demand / timeout) -> tạm né 15s và chuyển ngay sang model kế tiếp.
 */
async function generateContentWithRetry(
  model: any,
  contents: string | any[],
  timeoutMs = TEXT_TIMEOUT_MS,
  chain: string[] = MODEL_CHAIN
): Promise<any> {
  let lastError: any = null;
  const now = Date.now();
  const activeChain = chain.filter(name => (modelCooldownUntil.get(name) ?? 0) <= now);
  const candidates = activeChain.length > 0 ? activeChain : [chain[0]];

  for (const name of candidates) {
    const started = Date.now();
    try {
      const m = genAI!.getGenerativeModel(
        { model: name, generationConfig: model.generationConfig },
        { timeout: timeoutMs }
      );
      const result = await m.generateContent(contents);
      modelCooldownUntil.delete(name);
      console.log(`[Gemini] ${name} trả lời sau ${Date.now() - started}ms`);
      return result;
    } catch (error: any) {
      lastError = error;
      const msg = String(error?.message || error);
      if (msg.includes("PerDay") || msg.includes("per day")) {
        modelCooldownUntil.set(name, Date.now() + 30 * 60_000);
      } else if (msg.includes("429") || msg.includes("Quota exceeded")) {
        modelCooldownUntil.set(name, Date.now() + 15_000);
      } else if (msg.includes("503") || msg.includes("high demand") || msg.includes("aborted")) {
        modelCooldownUntil.set(name, Date.now() + 15_000);
      }
      console.warn(`[Gemini] ${name} lỗi sau ${Date.now() - started}ms: ${msg.slice(0, 120)}`);
      logGeminiError(`generateContent(${name})`, error);
    }
  }
  throw lastError;
}

// Store policies injected as context for policy questions
const STORE_POLICIES = `
CHÍNH SÁCH VÀ THÔNG TIN CỦA LUMI BEAUTY:
1. Giao hàng (Vận chuyển / Ship):
   - Miễn phí vận chuyển (Freeship) cho đơn hàng từ 500.000đ trở lên.
   - Đơn hàng dưới 500.000đ: Phí vận chuyển đồng giá 50.000đ.
   - Thanh toán bằng chuyển khoản ngân hàng: miễn phí vận chuyển với mọi giá trị đơn.
   - Thời gian nhận hàng: Từ 2 đến 5 ngày làm việc.
   - Giao nhanh trong 24h áp dụng cho khu vực nội thành TP.HCM và Hà Nội.
2. Đổi trả & Hoàn tiền:
   - Đổi trả sản phẩm trong vòng 7 ngày nếu lỗi từ nhà sản xuất.
   - Hoàn tiền 100% nếu phát hiện hàng không đúng mô tả hoặc hàng giả, hàng nhái. Lumi Beauty cam kết 100% sản phẩm chính hãng có tem mác đầy đủ.
3. Khuyến mãi & Flash Sale:
   - Đang có chương trình giảm giá lên đến 11% cho hàng trăm sản phẩm dưỡng da và trang điểm.
   - Flash Sale hàng tuần diễn ra vào Thứ Sáu và Thứ Bảy.
   - Quà tặng đặc biệt nhân dịp sinh nhật dành riêng cho khách hàng VIP.
4. Liên hệ & Chăm sóc khách hàng:
   - Hotline hỗ trợ miễn phí: 1800-xxxx (làm việc từ 8:00 đến 21:00 hàng ngày).
   - Email: support@lumibeauty.vn.
   - Kênh Zalo OA chính thức: Lumi Beauty Official.
   - Cam kết phản hồi và hỗ trợ giải quyết vấn đề của khách hàng trong vòng 15 phút.
`;

export interface IntentAnalysis {
  intent: "product_recommendation" | "policy_shipping" | "policy_return" | "promotion_info" | "contact_info" | "chitchat";
  skinType: "da dầu" | "da khô" | "da hỗn hợp" | "da nhạy cảm" | "da thường" | null;
  concern: "mụn" | "nám thâm" | "lão hóa" | "khô ráp" | "lỗ chân lông" | "chống nắng" | "trang điểm" | null;
  searchKeywords: string[];
  /** Từng sản phẩm khách hỏi trong cùng câu (vd. kem chống nắng d'Alba + xịt khoáng d'Alba) */
  productGroups?: ProductGroup[];
  budgetMin: number | null;
  budgetMax: number | null;
}

// Helper to convert base64 image data for Gemini API
function fileToGenerativePart(base64Data: string) {
  const match = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return {
      inlineData: {
        data: base64Data,
        mimeType: "image/jpeg"
      }
    };
  }
  return {
    inlineData: {
      data: match[2],
      mimeType: match[1]
    }
  };
}

function stripVietnameseAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

// Bảng ánh xạ từ khóa sản phẩm & thương hiệu phổ biến trong kho (có dấu & không dấu -> từ khóa chuẩn trong DB)
const PRODUCT_KEYWORD_MAP: Array<{ patterns: string[]; keyword: string }> = [
  { patterns: ["kem chong nang", "chong nang", "sunscreen", "kcn"], keyword: "kem chống nắng" },
  { patterns: ["sua rua mat", "rua mat", "cleanser", "srm"], keyword: "sữa rửa mặt" },
  { patterns: ["tay trang", "micellar", "nuoc tay trang", "dau tay trang"], keyword: "tẩy trang" },
  { patterns: ["bong tay trang"], keyword: "bông tẩy trang" },
  { patterns: ["toner", "nuoc hoa hong", "nuoc can bang", "nuoc than"], keyword: "toner" },
  { patterns: ["serum", "tinh chat", "ampoule", "essence"], keyword: "serum" },
  { patterns: ["kem duong", "duong am", "moisturizer", "gel duong"], keyword: "kem dưỡng" },
  { patterns: ["mat na", "mask"], keyword: "mặt nạ" },
  { patterns: ["tay te bao chet", "tay da chet", "bha", "aha"], keyword: "tẩy tế bào chết" },
  { patterns: ["xit khoang", "sit khoang", "xit duong", "nuoc xit", "mist khoang"], keyword: "xịt khoáng" },
  { patterns: ["cushion", "phan nuoc"], keyword: "cushion" },
  { patterns: ["kem nen", "foundation"], keyword: "kem nền" },
  { patterns: ["che khuyet diem", "concealer"], keyword: "che khuyết điểm" },
  { patterns: ["phan phu", "powder"], keyword: "phấn phủ" },
  { patterns: ["phan ma", "ma hong", "blush"], keyword: "phấn má" },
  { patterns: ["ke mat", "eyeliner"], keyword: "kẻ mắt" },
  { patterns: ["ke may", "chi ke may", "eyebrow"], keyword: "kẻ mày" },
  { patterns: ["mascara", "chuot mi"], keyword: "mascara" },
  { patterns: ["phan mat", "bang mat", "eyeshadow"], keyword: "phấn mắt" },
  { patterns: ["son", "lipstick", "son moi", "son kem", "son thoi", "son duong"], keyword: "son" },
  { patterns: ["dau goi", "shampoo"], keyword: "dầu gội" },
  { patterns: ["dau xa", "conditioner", "kem u toc", "xit duong toc"], keyword: "dầu xả" },
  { patterns: ["nuoc hoa", "perfume"], keyword: "nước hoa" },
  { patterns: ["xit thom", "body mist"], keyword: "xịt thơm" },
  // Thương hiệu
  { patterns: ["skin1004", "centella", "madagascar"], keyword: "skin1004" },
  { patterns: ["cocoon", "bi dao", "ca phe dak lak", "buoi", "nghe hung yen", "dua hau giang"], keyword: "cocoon" },
  { patterns: ["maybelline"], keyword: "maybelline" },
  { patterns: ["anessa"], keyword: "anessa" },
  { patterns: ["dior", "sauvage"], keyword: "dior" },
  { patterns: ["chanel"], keyword: "chanel" },
  { patterns: ["laneige"], keyword: "laneige" },
  { patterns: ["clio"], keyword: "clio" },
  { patterns: ["mistine"], keyword: "mistine" },
  { patterns: ["judydoll"], keyword: "judydoll" },
  { patterns: ["3ce"], keyword: "3ce" },
  { patterns: ["silkygirl"], keyword: "silkygirl" },
  { patterns: ["bioderma"], keyword: "bioderma" },
  { patterns: ["romand"], keyword: "romand" },
  { patterns: ["peripera"], keyword: "peripera" },
  { patterns: ["bbia"], keyword: "bbia" },
  { patterns: ["focallure"], keyword: "focallure" },
  { patterns: ["colorkey"], keyword: "colorkey" },
  { patterns: ["klairs"], keyword: "klairs" },
  { patterns: ["dr.pepti", "dr pepti"], keyword: "dr.pepti" },
  { patterns: ["cnp"], keyword: "cnp" },
  { patterns: ["la roche-posay", "la roche posay", "laroche"], keyword: "la roche-posay" },
  { patterns: ["cerave"], keyword: "cerave" },
  { patterns: ["paula's choice", "paula choice"], keyword: "paula" },
  { patterns: ["cosrx"], keyword: "cosrx" },
  { patterns: ["innisfree"], keyword: "innisfree" },
  { patterns: ["hada labo"], keyword: "hada labo" },
  { patterns: ["senka"], keyword: "senka" },
  { patterns: ["simple"], keyword: "simple" },
  { patterns: ["dalba", "d alba", "d'alba", "d’alba", "d' alba", "d’ alba"], keyword: "d'alba" },
  { patterns: ["vichy"], keyword: "vichy" },
  { patterns: ["garnier"], keyword: "garnier" },
  { patterns: ["neutrogena"], keyword: "neutrogena" },
  { patterns: ["eucerin"], keyword: "eucerin" },
  { patterns: ["the ordinary"], keyword: "the ordinary" },
];

// Từ khóa là LOẠI SẢN PHẨM (phần còn lại của bảng là thương hiệu)
const BRAND_START = PRODUCT_KEYWORD_MAP.findIndex((x) => x.keyword === "skin1004");
const TYPE_KEYWORDS = new Set(PRODUCT_KEYWORD_MAP.slice(0, BRAND_START).map((x) => x.keyword));

/** Một sản phẩm khách hỏi: loại sản phẩm + thương hiệu + từ mô tả thêm (vd. "nâng tone") */
export interface ProductGroup {
  types: string[];
  brands: string[];
  terms: string[];
}

const REF_BRAND = /\b(nha nay|hang nay|nha do|hang do|cung hang|cung nha|cua ho|cua hang nay|cua nha nay)\b/;
const GROUP_STOP = new Set([
  "tu", "van", "cho", "minh", "toi", "em", "chi", "anh", "ban", "shop", "oi", "voi", "cua", "nha", "nay", "hang", "loai",
  "san", "pham", "mua", "can", "muon", "tim", "xem", "goi", "y", "gi", "nao", "co", "khong", "duoc", "di", "luon", "va",
  "cai", "mot", "nhung", "cac", "da", "dau", "kho", "thuong", "nhay", "cam", "hon", "hop", "giup", "lam", "dep", "the",
  "nhe", "ah", "a", "u", "ha", "do", "ho", "cung", "kem", "theo", "them",
]);

/**
 * Tách câu thành từng sản phẩm khách hỏi: "kem chống nắng nâng tone của dalba và sịt khoáng nhà này"
 * -> [{kem chống nắng, d'alba, [nang, tone]}, {xịt khoáng, d'alba}]. "nhà này / hãng này" = thương hiệu vừa nhắc.
 */
function extractProductGroups(msgClean: string, contextClean: string): ProductGroup[] {
  const find = (text: string, wantType: boolean) =>
    PRODUCT_KEYWORD_MAP.filter((item, i) => (i < BRAND_START) === wantType && item.patterns.some((p) => text.includes(p))).map((x) => x.keyword);
  const contextBrands = find(contextClean, false);
  const groups: ProductGroup[] = [];
  let lastBrands: string[] = [];
  for (const seg of msgClean.split(/\s(?:va|voi|cung voi|kem theo)\s|[,;+&]/)) {
    const s = seg.trim();
    if (!s) continue;
    const types = [...new Set(find(s, true))];
    let brands = [...new Set(find(s, false))];
    if (!brands.length && REF_BRAND.test(s)) brands = lastBrands.length ? lastBrands : contextBrands;
    if (!types.length && !brands.length) continue;
    // Từ còn lại (bỏ phần đã nhận là loại / thương hiệu) dùng làm điểm cộng khi xếp hạng, vd. "nang tone"
    let rest = ` ${s} `;
    for (const item of PRODUCT_KEYWORD_MAP) for (const p of item.patterns) rest = rest.split(` ${p} `).join(" ");
    const terms = rest.split(/\s+/).filter((w) => w.length >= 2 && !GROUP_STOP.has(w) && !/^\d+k?$/.test(w));
    if (types.length) types.forEach((t) => groups.push({ types: [t], brands, terms }));
    else if (groups.length && !groups[groups.length - 1].brands.length) groups[groups.length - 1].brands = brands;
    else groups.push({ types: [], brands, terms });
    if (brands.length) lastBrands = brands;
  }
  return groups.slice(0, 4);
}

/**
 * Trích xuất nhanh ý định, loại da, vấn đề da, ngân sách và từ khóa tìm sản phẩm ngay tại local (0ms).
 * Giúp giảm một nửa số lần gọi Gemini cho mỗi tin nhắn chat (tránh lỗi 503 quá tải & tiết kiệm 50% quota).
 */
export async function analyzeUserIntent(message: string, history: any[]): Promise<IntentAnalysis> {
  const recentCustomerText = [
    ...(history || [])
      .slice(-4)
      .filter(h => h && h.from !== "bot" && typeof h.text === "string")
      .map(h => h.text),
    message,
  ].join(" ");

  const msgLower = message.toLowerCase().trim();
  const msgClean = stripVietnameseAccents(msgLower);
  const contextClean = stripVietnameseAccents(recentCustomerText.toLowerCase());

  // 1. Trích xuất loại da (từ tin nhắn hiện tại hoặc ngữ cảnh gần đây)
  const detectSkinType = (text: string): IntentAnalysis["skinType"] => {
    if (/\b(da hon hop|hon hop)\b/.test(text)) return "da hỗn hợp";
    if (/\b(da nhay cam|nhay cam|kich ung|di ung)\b/.test(text)) return "da nhạy cảm";
    if (/\b(da dau|bong dau|nhieu dau|kiem dau|da nhon)\b/.test(text)) return "da dầu";
    if (/\b(da kho|thieu am|bong troc)\b/.test(text)) return "da khô";
    if (/\b(da thuong)\b/.test(text)) return "da thường";
    return null;
  };
  const skinType = detectSkinType(msgClean) || detectSkinType(contextClean);

  // 2. Trích xuất vấn đề da / nhu cầu
  const detectConcern = (text: string): IntentAnalysis["concern"] => {
    if (/\b(mun|ngua mun|tri mun|acne)\b/.test(text)) return "mụn";
    if (/\b(nam|tham|tan nhang|dom nau|trang da|sang da|deu mau)\b/.test(text)) return "nám thâm";
    if (/\b(lao hoa|nep nhan|chong lao hoa|tre hoa|retinol|peptide)\b/.test(text)) return "lão hóa";
    if (/\b(lo chan long)\b/.test(text)) return "lỗ chân lông";
    if (/\b(chong nang|kem chong nang|spf|tia uv)\b/.test(text)) return "chống nắng";
    if (/\b(trang diem|makeup|make up|son|cushion|phan nuoc|kem nen|ma hong|ke mat|mascara)\b/.test(text)) return "trang điểm";
    if (/\b(kho rap|cap am|duong am|bong troc|phuc hoi)\b/.test(text)) return "khô ráp";
    return null;
  };
  const concern = detectConcern(msgClean) || detectConcern(contextClean);

  // 3. Trích xuất từ khóa sản phẩm / thương hiệu trong tin nhắn mới nhất (nếu không có thì lấy trong ngữ cảnh)
  const extractKeywords = (text: string): string[] => {
    const found: string[] = [];
    for (const item of PRODUCT_KEYWORD_MAP) {
      if (item.patterns.some(p => text.includes(p))) {
        if (!found.includes(item.keyword)) {
          found.push(item.keyword);
        }
      }
      if (found.length >= 3) break;
    }
    return found;
  };
  let searchKeywords = extractKeywords(msgClean);
  if (searchKeywords.length === 0) {
    searchKeywords = extractKeywords(contextClean);
  }

  // 4. Trích xuất khoảng giá (budgetMin / budgetMax)
  let budgetMin: number | null = null;
  let budgetMax: number | null = null;
  const parsePrice = (rawAmt: string, unit?: string): number => {
    const cleaned = rawAmt.replace(/[.,]/g, "");
    const num = Number(cleaned);
    if (!Number.isFinite(num)) return 0;
    if (unit === "tr" || unit === "trieu") return num * 1_000_000;
    if (unit === "k" || unit === "nghin" || unit === "ngan" || num < 1000) return num * 1_000;
    return num;
  };
  const rangeMatch = msgClean.match(/(?:tu|khoang)\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu)?\s*(?:den|-|toi)\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu)?/);
  if (rangeMatch) {
    budgetMin = parsePrice(rangeMatch[1], rangeMatch[2] || rangeMatch[4]);
    budgetMax = parsePrice(rangeMatch[3], rangeMatch[4] || rangeMatch[2]);
  } else {
    const underMatch = msgClean.match(/(?:duoi|nho hon|toi da|tam|khoang)\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu|d|vnd)?/);
    if (underMatch) {
      budgetMax = parsePrice(underMatch[1], underMatch[2]);
    }
    const overMatch = msgClean.match(/(?:tren|tu|hon)\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu|d|vnd)?/);
    if (overMatch && !underMatch) {
      budgetMin = parsePrice(overMatch[1], overMatch[2]);
    }
  }

  // 5. Phân loại Intent
  let intent: IntentAnalysis["intent"] = "product_recommendation";
  const hasProductSignal = searchKeywords.length > 0 || skinType !== null || concern !== null || budgetMax !== null || budgetMin !== null;

  if (/\b(ship|phi ship|van chuyen|giao hang|freeship|bao lau nhan)\b/.test(msgClean)) {
    intent = "policy_shipping";
  } else if (/\b(doi tra|hoan tien|hang gia|hang nhai|chinh hang|bao hanh)\b/.test(msgClean)) {
    intent = "policy_return";
  } else if (/\b(khuyen mai|flash sale|giam gia|voucher|ma giam|uu dai)\b/.test(msgClean) && searchKeywords.length === 0) {
    intent = "promotion_info";
  } else if (/\b(hotline|lien he|so dien thoai|email|zalo|dia chi|gio mo cua|cham soc khach hang)\b/.test(msgClean)) {
    intent = "contact_info";
  } else if (
    !hasProductSignal &&
    /^(xin chao|chao|hello|hi|hey|cam on|thank|thanks|ok|da|vang|tam biet|bye)\b/.test(msgClean) &&
    msgClean.split(/\s+/).length <= 6
  ) {
    intent = "chitchat";
  }

  const productGroups = extractProductGroups(msgClean, contextClean);

  return {
    intent,
    skinType,
    concern,
    searchKeywords,
    productGroups: productGroups.length ? productGroups : undefined,
    budgetMin,
    budgetMax,
  };
}

/** Bỏ dấu + mọi ký tự không phải chữ/số: "D’ Alba" -> "dalba", "Xịt khoáng" -> "xitkhoang" */
const compact = (s: string) => stripVietnameseAccents(s.toLowerCase()).replace(/[^a-z0-9]/g, "");

/** Từ khóa rời (vd. ["kem chống nắng", "serum", "skin1004"]) -> mỗi loại sản phẩm một nhóm, thương hiệu áp cho mọi nhóm */
function groupsFromKeywords(keywords: string[]): ProductGroup[] {
  const types = keywords.filter((k) => TYPE_KEYWORDS.has(k));
  const others = keywords.filter((k) => !TYPE_KEYWORDS.has(k));
  if (types.length) return types.map((t) => ({ types: [t], brands: others, terms: [] }));
  return others.length ? [{ types: [], brands: others, terms: [] }] : [];
}

type CatalogProduct = Awaited<ReturnType<typeof loadCatalog>>[number];
let catalogCache: { at: number; items: CatalogProduct[] } | null = null;

async function loadCatalog() {
  const rows = await prisma.product.findMany({
    where: { status: "published", stockStatus: "instock" },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      primaryCategory: { select: { name: true, slug: true } },
    },
  });
  return rows.map((p) => ({ p, name: compact(p.name), slug: compact(p.slug), category: compact(p.primaryCategory?.name ?? "") }));
}

/** Danh sách sản phẩm đang bán (cache 60 giây, kho ~350 sản phẩm) */
async function catalog() {
  if (!catalogCache || Date.now() - catalogCache.at > 60_000) {
    catalogCache = { at: Date.now(), items: await loadCatalog() };
  }
  return catalogCache.items;
}

/**
 * Tìm riêng cho từng sản phẩm khách hỏi rồi gộp (tối đa 3 sản phẩm / nhóm, 6 tổng).
 * Điểm: đúng loại (tên / danh mục) + đúng thương hiệu + từ mô tả thêm ("nâng tone") + hợp loại da.
 * Nhóm có thương hiệu mà kho có hàng của hãng đó thì chỉ lấy hàng của hãng đó.
 */
async function rankedProductSearch(
  groups: ProductGroup[],
  opts: { skinType: IntentAnalysis["skinType"]; budgetMin: number | null; budgetMax: number | null }
) {
  return (await rankedCatalogSearch(groups, opts)).map(({ p }) => toProductResult(p));
}

/**
 * Cho chatbot dự phòng (khi Gemini lỗi / quá tải): câu có nêu LOẠI sản phẩm ("kem chống nắng", "sữa rửa mặt")
 * thì tìm theo đúng loại đó (tên / danh mục), tránh kiểu tách từ lẻ "kem" + "chống" + "nắng" ra cả kem nền.
 * Trả về bản ghi Prisma (có images, primaryCategory). Rỗng nếu câu không nêu loại sản phẩm.
 */
export async function searchCatalogByProductType(message: string, history: any[] = []) {
  const intent = await analyzeUserIntent(message, history);
  const groups = (intent.productGroups ?? []).filter((g) => g.types.length);
  if (!groups.length) return [];
  return (await rankedCatalogSearch(groups, intent)).map(({ p }) => p);
}

async function rankedCatalogSearch(
  groups: ProductGroup[],
  opts: { skinType: IntentAnalysis["skinType"]; budgetMin: number | null; budgetMax: number | null }
) {
  const items = (await catalog()).filter(({ p }) => {
    const price = Number(p.priceMin ?? 0);
    return (opts.budgetMin == null || price >= opts.budgetMin) && (opts.budgetMax == null || price <= opts.budgetMax);
  });
  const skin = opts.skinType ? compact(opts.skinType) : null;
  const perGroup = groups.length > 1 ? 3 : 6;
  const picked = new Map<string, CatalogProduct>();

  for (const g of groups) {
    const types = g.types.map(compact);
    const brands = g.brands.map(compact);
    const terms = g.terms.map(compact).filter((t) => t.length >= 2);
    const scored = items
      .map((it) => {
        const typeInName = types.some((t) => it.name.includes(t));
        const typeInCat = types.some((t) => it.category.includes(t));
        const brandHit = brands.some((b) => it.name.includes(b) || it.slug.includes(b));
        let score = 0;
        if (typeInName) score += 6;
        else if (typeInCat) score += 4;
        if (brandHit) score += 5;
        score += terms.filter((t) => it.name.includes(t)).length;
        if (skin && it.name.includes(skin)) score += 1;
        if (it.p.isFeatured) score += 0.5;
        return { it, score, typeOk: !types.length || typeInName || typeInCat, brandHit };
      })
      .filter((x) => x.typeOk && (types.length || x.brandHit) && x.score > 0)
      .sort((a, b) => b.score - a.score);
    // Khách nêu hãng: có hàng của hãng thì chỉ lấy hãng đó, không có thì gợi ý cùng loại hãng khác
    const pool = brands.length && scored.some((x) => x.brandHit) ? scored.filter((x) => x.brandHit) : scored;
    for (const x of pool.slice(0, perGroup)) picked.set(x.it.p.id.toString(), x.it);
  }
  return [...picked.values()].slice(0, 6);
}

function toProductResult(p: {
  id: bigint; name: string; slug: string; priceMin: bigint | null; compareAtPriceMin: bigint | null;
  excerpt: string | null; description: string | null;
  primaryCategory: { name: string } | null; images: Array<{ path: string }>;
}) {
  const price = Number(p.priceMin ?? 0);
  const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
  const discount = comparePrice && comparePrice > price ? Math.round((1 - price / comparePrice) * 100) : undefined;
  const descriptionClean = p.excerpt || (p.description ? p.description.replace(/<[^>]*>/g, "").slice(0, 200) : "");
  return {
    id: p.id.toString(),
    name: p.name,
    slug: p.slug,
    price,
    comparePrice,
    discount,
    category: p.primaryCategory?.name ?? "",
    image: p.images[0]?.path,
    description: descriptionClean,
  };
}

/**
 * Searches the Prisma database for products using extracted keywords and constraints
 */
export async function searchProductsForRAG(intentData: IntentAnalysis) {
  const { searchKeywords, skinType, concern, budgetMin, budgetMax } = intentData;

  // Nếu khách chỉ nêu loại da hoặc vấn đề da mà chưa nêu tên loại sản phẩm cụ thể,
  // tự động bổ sung từ khóa danh mục phù hợp để luôn có sản phẩm gợi ý từ kho.
  let effectiveKeywords = [...(searchKeywords || [])];
  if (effectiveKeywords.length === 0) {
    if (concern === "mụn") effectiveKeywords = ["serum", "sữa rửa mặt", "toner"];
    else if (concern === "nám thâm") effectiveKeywords = ["serum", "kem chống nắng", "kem dưỡng"];
    else if (concern === "lão hóa") effectiveKeywords = ["serum", "kem dưỡng"];
    else if (concern === "chống nắng") effectiveKeywords = ["kem chống nắng"];
    else if (concern === "trang điểm") effectiveKeywords = ["son", "cushion", "phấn"];
    else if (concern === "lỗ chân lông") effectiveKeywords = ["toner", "serum", "tẩy trang"];
    else if (concern === "khô ráp" || skinType === "da khô") effectiveKeywords = ["kem dưỡng", "serum", "mặt nạ"];
    else if (skinType === "da dầu" || skinType === "da hỗn hợp") effectiveKeywords = ["sữa rửa mặt", "toner", "kem chống nắng"];
    else if (skinType === "da nhạy cảm") effectiveKeywords = ["kem dưỡng", "tẩy trang", "sữa rửa mặt"];
  }

  // Tìm theo từng sản phẩm khách hỏi (mỗi loại tìm riêng rồi gộp), xếp hạng theo tên / danh mục
  const groups: ProductGroup[] = intentData.productGroups?.length
    ? intentData.productGroups
    : groupsFromKeywords(effectiveKeywords);
  if (groups.length) {
    const ranked = await rankedProductSearch(groups, { skinType, budgetMin, budgetMax });
    if (ranked.length) return ranked;
  }

  // Build prisma where clause
  const andConditions: any[] = [
    { status: "published" },
    { stockStatus: "instock" }
  ];

  // Price constraints
  if (budgetMin !== null) {
    andConditions.push({ priceMin: { gte: BigInt(budgetMin) } });
  }
  if (budgetMax !== null) {
    andConditions.push({ priceMin: { lte: BigInt(budgetMax) } });
  }

  // Keyword match (across name, slug, excerpt, description)
  if (effectiveKeywords.length > 0) {
    const keywordConditions = effectiveKeywords.map(kw => ({
      OR: [
        { name: { contains: kw, mode: "insensitive" as const } },
        { slug: { contains: kw, mode: "insensitive" as const } },
        { excerpt: { contains: kw, mode: "insensitive" as const } },
        { description: { contains: kw, mode: "insensitive" as const } }
      ]
    }));
    andConditions.push({ AND: keywordConditions });
  }

  let products = await prisma.product.findMany({
    where: { AND: andConditions },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      primaryCategory: { select: { name: true, slug: true } }
    },
    orderBy: { isFeatured: "desc" },
    take: 6
  });

  // If no products found, perform a broader search using OR on keywords
  if (products.length === 0 && effectiveKeywords.length > 0) {
    const orConditions = effectiveKeywords.map(kw => ({
      OR: [
        { name: { contains: kw, mode: "insensitive" as const } },
        { slug: { contains: kw, mode: "insensitive" as const } }
      ]
    }));

    products = await prisma.product.findMany({
      where: {
        status: "published",
        stockStatus: "instock",
        OR: orConditions
      },
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        primaryCategory: { select: { name: true, slug: true } }
      },
      orderBy: { isFeatured: "desc" },
      take: 6
    });
  }

  return products.map(p => {
    const price = Number(p.priceMin ?? 0);
    const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
    const discount = comparePrice && comparePrice > price
      ? Math.round((1 - price / comparePrice) * 100) : undefined;

    // Parse product details or meta to give LLM rich context
    const descriptionClean = p.excerpt || (p.description ? p.description.replace(/<[^>]*>/g, "").slice(0, 200) : "");

    return {
      id: p.id.toString(),
      name: p.name,
      slug: p.slug,
      price,
      comparePrice,
      discount,
      category: p.primaryCategory?.name ?? "",
      image: p.images[0]?.path,
      description: descriptionClean
    };
  });
}

/**
 * Identifies a product or skin issue from an uploaded base64 image
 */
export async function analyzeUploadedImage(base64Image: string): Promise<{
  reply: string;
  options: string[];
  suggestedKeywords: string[];
}> {
  if (!genAI) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" }
  });

  const imagePart = fileToGenerativePart(base64Image);

  const prompt = `
Bạn là chuyên gia soi da và nhận diện mỹ phẩm của Lumi Beauty.
Khách hàng vừa tải lên một bức ảnh (có thể là ảnh chụp sản phẩm skincare/trang điểm hoặc ảnh chụp làn da của họ).

Hãy phân tích hình ảnh này và trả về kết quả dưới dạng JSON có cấu trúc sau:
1. "reply": Tin nhắn phản hồi thân thiện, chuyên nghiệp bằng tiếng Việt.
   - Nếu là ảnh sản phẩm: Nhận diện tên sản phẩm, hãng sản xuất, công dụng chính. Chào đón và hỏi xem họ có muốn mua, tìm sản phẩm tương tự, hoặc tư vấn độ phù hợp không.
   - Nếu là ảnh làn da: Nhận xét sơ bộ (ví dụ: có vết đỏ, mụn viêm, bóng dầu, khô ráp) một cách tế nhị, và đề xuất tư vấn routine khắc phục.
   - Nếu là ảnh khác không liên quan: Nhắc nhở nhẹ nhàng đây là chatbot tư vấn mỹ phẩm.
2. "options": Mảng gồm 3-4 câu gợi ý hành động tiếp theo của khách hàng (ví dụ: ["Sản phẩm này giá bao nhiêu?", "Có hợp cho da dầu mụn?", "Tư vấn routine chăm sóc da"]).
3. "suggestedKeywords": Mảng chứa 1-3 từ khóa sản phẩm thực tế có liên quan đến ảnh (ví dụ: tên thương hiệu hoặc loại sản phẩm như ["skin1004", "kem chống nắng"]) để hệ thống tự tìm kiếm sản phẩm đề xuất.

Chú ý: Trả về ĐÚNG cấu trúc JSON, không kèm thêm giải thích ngoài JSON.
`;

  try {
    const result = await generateContentWithRetry(model, [prompt, imagePart], IMAGE_TIMEOUT_MS);
    const text = result.response.text();
    return JSON.parse(text);
  } catch (error) {
    console.error("Error analyzing image with Gemini:", error);
    logGeminiError("analyzeUploadedImage", error);
    return {
      reply: "Mình đã nhận được ảnh của bạn! 📸\nBạn có muốn biết thêm điều gì về sản phẩm này hay cần tư vấn routine phù hợp không? Nhắn cho mình biết nhé!",
      options: ["Tư vấn phù hợp da dầu mụn", "Cách sử dụng đúng", "Sản phẩm tương tự giá tốt hơn"],
      suggestedKeywords: ["serum", "kem chống nắng"]
    };
  }
}

/** Kết quả phân tích tình trạng da khách gửi từ trang /skin-analysis sang khung chat */
export interface SkinChatProfile {
  skinType?: string;
  score?: number | null;
  concerns?: string[];
  summary?: string;
}

/** "Da hỗn hợp thiên dầu" -> "da hỗn hợp"; dùng khi khách không tự nói loại da trong câu hỏi */
export function skinTypeFromProfile(profile?: SkinChatProfile | null): IntentAnalysis["skinType"] {
  const s = (profile?.skinType || "").toLowerCase();
  if (!s) return null;
  if (s.includes("hỗn hợp")) return "da hỗn hợp";
  if (s.includes("dầu")) return "da dầu";
  if (s.includes("khô")) return "da khô";
  if (s.includes("nhạy cảm")) return "da nhạy cảm";
  if (s.includes("thường")) return "da thường";
  return null;
}

/** Tình trạng nặng nhất trong kết quả phân tích -> nhóm vấn đề da của bộ tìm sản phẩm */
export function concernFromProfile(profile?: SkinChatProfile | null): IntentAnalysis["concern"] {
  for (const c of profile?.concerns || []) {
    const s = c.toLowerCase();
    if (s.includes("mụn")) return "mụn";
    if (s.includes("nám") || s.includes("thâm") || s.includes("đốm") || s.includes("sắc tố")) return "nám thâm";
    if (s.includes("nhăn") || s.includes("lão hóa")) return "lão hóa";
    if (s.includes("lỗ chân lông")) return "lỗ chân lông";
    if (s.includes("khô")) return "khô ráp";
  }
  return null;
}

/**
 * Synthesizes a beautiful and expert final response using context (policies, matched products, and chat history)
 */
export async function generateChatResponse(
  message: string,
  history: any[],
  intentData: IntentAnalysis,
  matchedProducts: any[],
  skinProfile?: SkinChatProfile | null
): Promise<{
  reply: string;
  recommendedProductIds: string[];
  options: string[];
  step: string;
}> {
  if (!genAI) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" }
  });

  const chatHistoryStr = history
    .slice(-8)
    .map(h => `${h.from === "bot" ? "Lumi AI" : "Customer"}: ${h.text || "[Ảnh sản phẩm]"}`)
    .join("\n");

  const productsContext = matchedProducts.length > 0
    ? matchedProducts.map(p => `- ID: ${p.id}, Name: ${p.name}, Price: ${p.price}đ, Category: ${p.category}, Description: ${p.description}`).join("\n")
    : "Không có sản phẩm nào trong kho khớp trực tiếp.";

  const prompt = `
Bạn là Lumi AI — một trợ lý tư vấn sắc đẹp và chăm sóc khách hàng cực kỳ thông minh, khéo léo và giàu kinh nghiệm tại cửa hàng mỹ phẩm chính hãng "Lumi Beauty".
Nhiệm vụ của bạn là trả lời câu hỏi mới nhất của khách hàng một cách thân thiện, sử dụng các icon (🌸, 🧴, 💄, 🛍️...) và định dạng markdown (ví dụ: bôi đậm **tên sản phẩm**).

THÔNG TIN CONTEXT CỦA BẠN:
1. Lịch sử trò chuyện gần đây:
${chatHistoryStr}

2. Tin nhắn mới nhất của khách hàng:
"${message}"

3. Ý định đã được phân tích:
- Intent: ${intentData.intent}
- Skin Type: ${intentData.skinType || "Chưa xác định"}
- Skin Concern: ${intentData.concern || "Chưa xác định"}

4. Danh sách sản phẩm có trong kho của cửa hàng có thể gợi ý (CHỈ GỢI Ý CÁC SẢN PHẨM TRONG DANH SÁCH NÀY, KHÔNG ĐƯỢC TỰ BỊA RA SẢN PHẨM KHÁC):
${productsContext}

5. Chính sách cửa hàng (sử dụng khi khách hỏi về giao hàng, ship, đổi trả, bảo hành, khuyến mãi, liên hệ):
${STORE_POLICIES}
${skinProfile?.skinType ? `
6. Kết quả phân tích tình trạng da gần nhất của khách (khách đã gửi từ trang phân tích da; dùng kết quả này khi tư vấn, KHÔNG hỏi lại loại da):
- Loại da: ${skinProfile.skinType}
- Điểm da: ${skinProfile.score ?? "chưa có"}/100
- Tình trạng cần chú ý: ${(skinProfile.concerns || []).join(", ") || "không có tình trạng đáng lo"}
${skinProfile.summary ? `- Nhận xét: ${skinProfile.summary}` : ""}
` : ""}
HƯỚNG DẪN TRẢ LỜI:
- Trả lời bằng tiếng Việt, giọng điệu ngọt ngào, chuyên nghiệp, chu đáo như nhân viên tư vấn spa.
- Nếu khách cần tư vấn hoặc giới thiệu sản phẩm (intent "product_recommendation"):
  + Hãy giải thích tại sao sản phẩm đó phù hợp với tình trạng da hoặc nhu cầu của họ.
  + Gợi ý tối đa 3-4 sản phẩm phù hợp nhất có trong danh sách trên. Nêu tên sản phẩm và đặc điểm nổi bật ngắn gọn.
  + Thêm ID của các sản phẩm được chọn vào mảng "recommendedProductIds" trong kết quả JSON để hiển thị thẻ sản phẩm. Không ghi ID trong "reply".
  + Nếu có kết quả phân tích tình trạng da (mục 6), giải thích sản phẩm hợp với loại da và tình trạng da trong kết quả đó.
- Nếu khách hỏi về chính sách cửa hàng (vận chuyển, đổi trả, sale, liên hệ): Hãy trích xuất thông tin chính xác từ Chính sách cửa hàng đã cung cấp ở trên để trả lời rõ ràng.
- Tạo ra 3-4 câu gợi ý hành động tiếp theo (options) thật tự nhiên, liên quan trực tiếp đến câu trả lời (ví dụ: ["Routine dùng sản phẩm này thế nào?", "Sản phẩm có làm bí da không?", "Xem thêm kem chống nắng"]).

Hãy trả về một đối tượng JSON có cấu trúc như sau:
{
  "reply": "Nội dung câu trả lời của bạn ở định dạng markdown...",
  "recommendedProductIds": ["id1", "id2"], // Mảng các ID sản phẩm (dưới dạng chuỗi) mà bạn đề xuất ở trên. Chỉ lấy ID từ danh sách sản phẩm được cung cấp!
  "options": ["Câu gợi ý 1", "Câu gợi ý 2", "Câu gợi ý 3"],
  "step": "free" // giữ nguyên hoặc đổi thành "product_consultation" nếu đang tư vấn sản phẩm cụ thể.
}

Chú ý: Trả về ĐÚNG cấu trúc JSON, không kèm thêm giải thích ngoài JSON.
`;

  const result = await generateContentWithRetry(model, prompt);
  const text = result.response.text();
  const responseJson = JSON.parse(text);

  return {
    reply: responseJson.reply || "Lumi AI luôn sẵn lòng hỗ trợ bạn! Bạn cần tư vấn thêm điều gì ạ? 💕",
    recommendedProductIds: responseJson.recommendedProductIds || [],
    options: responseJson.options || ["Tư vấn sản phẩm", "Chính sách ship", "Khuyến mãi hot"],
    step: responseJson.step || "free"
  };
}

// Đoán tuổi trên VÙNG MẶT đã cắt (YuNet). Đo 23/11/2026 trên 141 ảnh người Việt có tuổi thật
// (ai-service/eval_age.py -> reports/age_eval.json), đúng câu lệnh + temperature 0 như dưới đây:
//   gemini-flash-lite-latest (lúc đo = 3.5-flash-lite): sai TB 5,4 năm; 18-24 tuổi bị đoán GIÀ +4,1; 50+ trẻ -10,1
//   gemini-3.1-flash-lite:                              sai TB 5,1 năm; 18-24 tuổi +3,0; 25-34 -2,8; 35-49 -6,5; 50+ -8,4
// Gemini đoán người 20 và 30 tuổi gần như cùng mức (26-28) nên không hiệu chỉnh nào làm mọi nhóm tuổi lệch đều;
// các cách theo trung bình / phân vị còn đẩy người được đoán 28 lên 29 (calibrate_age.py).
// Theo yêu cầu "tuổi hiển thị phải thấp, không đoán già khách": TRỪ 3 NĂM, không xuống dưới 18 (nếu Gemini đoán
// dưới 18 thì giữ nguyên). Kết quả trên 141 ảnh: 18-24 tuổi ≈ đúng tuổi (+0,1), 25-34 thấp hơn 5,7, 35-49 thấp hơn
// 9,5, 50+ thấp hơn 11,4; số người bị đoán già hơn tuổi thật giảm từ 62 (bản cũ) xuống 26/141.
const AGE_MODEL = process.env.GEMINI_AGE_MODEL || "gemini-3.1-flash-lite";
const APPARENT_AGE_OFFSET = -3;
const MIN_DISPLAY_AGE = 18;

/** Tuổi nhìn từ ảnh (năm), đã hiệu chỉnh độ lệch; null nếu không gọi được Gemini. */
export async function estimateApparentAge(imagePart: any): Promise<number | null> {
  if (!genAI) return null;
  try {
    const model = { generationConfig: { responseMimeType: "application/json", temperature: 0 } };
    const result = await generateContentWithRetry(model, [
      'Estimate the age in years of the person in this photo. Answer JSON {"age": number}.',
      imagePart,
      // chạy song song với phân tích chính (giới hạn IMAGE_TIMEOUT_MS) nên chờ lâu hơn không làm báo cáo chậm,
      // mà giảm số lần phải chuyển sang model dự phòng (mức trừ 3 năm được đo cho gemini-3.1-flash-lite)
    ], IMAGE_TIMEOUT_MS, [AGE_MODEL, ...FALLBACK_MODELS]);
    const age = Number(JSON.parse(result.response.text()).age);
    if (!Number.isFinite(age) || age <= 5 || age >= 100) return null;
    const adjusted = age + APPARENT_AGE_OFFSET;
    // Không hạ xuống dưới 18; nhưng nếu Gemini vốn đoán dưới 18 thì giữ nguyên, không nâng tuổi lên
    return adjusted >= MIN_DISPLAY_AGE ? adjusted : Math.min(age, MIN_DISPLAY_AGE);
  } catch (err) {
    logGeminiError("estimateApparentAge", err);
    return null;
  }
}

export interface MultiAngleSkinReport {
  overallScore: number | null; // null: chưa chấm được (không có số đo ảnh)
  skinAge: number | null; // null: chưa ước tính được tuổi
  warning?: string; // cảnh báo chất lượng ảnh (vd. không thấy khuôn mặt)
  skinType: string;
  skinTypeDetail: string;
  concerns: string[];
  metrics: {
    moisture: number;
    oiliness: number;
    texture: number;
    pigmentation: number;
    sensitivity: number;
  };
  conditions: Array<{
    name: string;
    severity: "Tốt" | "Nhẹ" | "Trung bình" | "Cảnh báo";
    score: number;
    detail: string;
  }>;
  summary: string;
  routineAdvice: {
    morning: string[];
    evening: string[];
  };
  recommendedProducts: any[];
  skinTypeSource?: "quiz" | "model" | "gemini";
  skinAgeDetail?: string;
  skinAgeReason?: string | null; // "+1 năm do có dấu hiệu nếp nhăn"; null khi tuổi da không bị cộng
  aiAvailable?: boolean;
  aiModel?: {
    skinType: SkinClass;
    label: string;
    confidence: number;
    probabilities: Record<SkinClass, number>;
    oilScore?: number | null; // mức dầu 0 (khô) ... 4 (dầu), model v3
    testAccuracy?: number;
    measured?: SkinModelPrediction["measured"];
    conditions?: SkinModelPrediction["conditions"];
    faceDetected?: boolean[];
  } | null;
}

export async function analyzeSkinMultiAngle(
  images: { front?: string; left?: string; right?: string } | string[] | any,
  userNotes?: string,
  quizAnswers?: QuizAnswers
): Promise<MultiAngleSkinReport> {
  // Frontend gửi cả `list` lẫn front/left/right (trùng nhau) -> gom và loại trùng
  const rawImages: string[] = [];
  const pushImage = (img: any) => {
    if (img && typeof img === "string" && !rawImages.includes(img)) rawImages.push(img);
  };
  if (Array.isArray(images)) {
    images.forEach(pushImage);
  } else if (images && typeof images === "object") {
    if (Array.isArray(images.list)) images.list.forEach(pushImage);
    [images.front, images.left, images.right].forEach(pushImage);
  }
  if (rawImages.length === 0) {
    throw new SkinAnalysisError(400, "Cần ít nhất 1 ảnh khuôn mặt để phân tích da.");
  }
  const imageParts = rawImages.slice(0, 3).map(fileToGenerativePart);

  // Model loại da tự train (ai-service); null nếu service chưa chạy
  const prediction = await predictSkinType(rawImages);
  if (prediction) {
    console.log(`[SkinAI] ${prediction.skinType} (${(prediction.confidence * 100).toFixed(1)}%) mức dầu ${prediction.oilScore ?? "-"}/4`, prediction.probabilities, prediction.measured);
  }

  // Loại da: xác định CHỦ YẾU từ ảnh (model AI + độ bóng/độ sần trên ảnh chiếm 75%), câu trả lời chỉ bổ trợ nhỏ (25%)
  const quiz = isQuizComplete(quizAnswers) ? scoreQuiz(quizAnswers) : null;
  const combined = combineSkinTypeProbabilities(prediction, quiz ? quizProbabilities(quiz) : null);
  const finalType: SkinClass | null = combined.skinType;
  const skinTypeSource: "quiz" | "model" | "gemini" = combined.source;
  const typeProbs = combined.probabilities ?? undefined;
  if (quiz) console.log(`[SkinQuiz] ${quiz.skinType}${quiz.sensitive ? " + nhạy cảm" : ""}`, quiz.scores);

  // Điểm & tình trạng tính cố định từ chỉ số đo trên ảnh (cùng ảnh + câu trả lời -> cùng điểm)
  const assessment = prediction && typeProbs
    ? assessFromMeasurements(prediction.measured, typeProbs, quiz?.sensitivityLevel, prediction.conditions, prediction.oilScore)
    : null;

  const isSensitiveFromImageOrQuiz =
    (assessment ? assessment.metrics.sensitivity >= 60 : false) ||
    (!prediction && !!quiz?.sensitive);
  // Tên chi tiết theo mức dầu của model v3 (vd. "Da hỗn hợp thiên dầu"); model cũ -> tên 4 nhóm như trước
  const skinTypeLabel = finalType
    ? detailedSkinTypeLabel(finalType, prediction?.oilScore) + (isSensitiveFromImageOrQuiz ? ", nhạy cảm" : "")
    : null;
  const profile = finalType ? SKIN_TYPE_PROFILE[finalType] : null;

  // Tuổi nhìn từ ảnh: lời gọi Gemini riêng, chạy song song với phân tích chính (không làm chậm báo cáo)
  const agePart = prediction?.faceCrop ? fileToGenerativePart(prediction.faceCrop) : imageParts[0];
  const apparentAgePromise = agePart ? estimateApparentAge(agePart) : Promise.resolve(null);

  let matchedProducts: any[] = [];
  let geminiReport: any = null;

  if (genAI && imageParts.length > 0) {
    try {
      const model = genAI.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: { responseMimeType: "application/json", temperature: 0 }
      });

      const prompt = `
Bạn là chuyên viên tư vấn chăm sóc da của cửa hàng mỹ phẩm Lumi Beauty. Nhận xét chỉ để gợi ý cách chăm sóc và chọn sản phẩm, không thay cho việc khám da liễu.
Khách hàng đã cung cấp ${imageParts.length} ảnh soi da góc mặt (gồm trán, má trái, má phải) cùng ghi chú: "${userNotes || "Không có ghi chú thêm"}".
${skinTypeLabel ? `Loại da đã xác định ${prediction ? "chủ yếu từ phân tích hình ảnh AI đa góc mặt (kết hợp thông tin bổ trợ)" : "từ thông tin khách hàng cung cấp"}: "${skinTypeLabel}". Hãy dùng đúng loại da này cho trường "skinType" và phân tích các tình trạng khác cho phù hợp.\n` : ""}Không nêu con số tuổi trong "summary" và "skinTypeDetail" (tuổi da được tính riêng).\n${assessment ? `Kết quả đo trực tiếp trên ảnh (điểm tình trạng 0-100, cao = tốt): ${assessment.conditions.map((c) => `${c.name}: ${c.score} (${c.severity})`).join("; ")}. Nhận xét, "concerns" và chu trình chăm sóc phải nhất quán với các kết quả đo này.\n` : ""}
Hãy phân tích các hình ảnh này và trả về JSON đúng cấu trúc dưới đây. Các giá trị trong <...> chỉ là mô tả cần điền:
KHÔNG chép nguyên câu mô tả, chỉ ghi điều thật sự nhìn thấy trên ảnh của khách. Nếu ảnh không thấy rõ khuôn mặt
(chỉ là cận da, quá tối, bị che...) thì nói rõ điều đó trong "summary", không mô tả vùng trán / má / mũi không có trong ảnh.
{
  "overallScore": <số 0-100, điểm sức khỏe làn da>,
  "skinAge": <số, tuổi ước tính của làn da>,
  "skinType": "<loại da>",
  "skinTypeDetail": "<1-2 câu mô tả loại da theo những gì thấy trên ảnh>",
  "concerns": ["<tối đa 4 vấn đề da thấy trên ảnh, mỗi mục một cụm từ ngắn>"],
  "metrics": { "moisture": <0-100>, "oiliness": <0-100>, "texture": <0-100>, "pigmentation": <0-100>, "sensitivity": <0-100> },
  "conditions": [
    { "name": "<tên tình trạng>", "severity": "<Tốt | Nhẹ | Trung bình | Cảnh báo>", "score": <0-100, cao = tốt>, "detail": "<quan sát cụ thể trên ảnh>" }
  ],
  "summary": "<3-4 câu nhận xét tổng quan và hướng chăm sóc>",
  "routineAdvice": {
    "morning": ["Bước 1: <...>", "Bước 2: <...>", "Bước 3: <...>", "Bước 4: <...>"],
    "evening": ["Bước 1: <...>", "Bước 2: <...>", "Bước 3: <...>", "Bước 4: <...>"]
  },
  "searchKeywords": ["<2-4 LOẠI SẢN PHẨM bằng tiếng Việt có dấu, ví dụ: serum, kem chống nắng, kem dưỡng, sữa rửa mặt, toner>"]
}

Chú ý: Trả về ĐÚNG cấu trúc JSON chuẩn, không kèm văn bản ngoài JSON.
`;

      const result = await generateContentWithRetry(model, [prompt, ...imageParts], IMAGE_TIMEOUT_MS);
      const text = result.response.text();
      geminiReport = JSON.parse(text);
    } catch (err) {
      console.error("Gemini multi-angle skin analysis failed, using fallback:", err);
      logGeminiError("analyzeSkinMultiAngle", err);
    }
  }

  // Không có kết quả từ model ảnh lẫn Gemini -> không có gì dựa trên ảnh để báo cáo. Trước đây trả số mặc định
  // (điểm 78, tuổi 24, "nám nhẹ"...) trông như kết quả thật -> nay báo lỗi để khách thử lại.
  if (!prediction && !geminiReport) {
    throw new SkinAnalysisError(
      503,
      "Hệ thống phân tích ảnh đang bận nên chưa phân tích được ảnh của bạn. Vui lòng thử lại sau ít phút."
    );
  }

  // Ảnh không tìm thấy khuôn mặt (ảnh cận da, mặt quá nhỏ / tối / bị che): vẫn chấm nhưng báo khách độ tin cậy thấp
  const noFace = !!prediction?.faceDetected?.length && prediction.faceDetected.every((f) => !f);
  const warning = noFace
    ? "Không nhận ra khuôn mặt trong ảnh nên kết quả có thể kém chính xác. Hãy chụp chính diện, đủ sáng, thấy rõ cả khuôn mặt."
    : undefined;

  // Gợi ý sản phẩm theo loại da (lọc sản phẩm ghi rõ cho loại da khác, sản phẩm tóc / phụ kiện)
  const keywordSets = [
    geminiReport?.searchKeywords,
    profile?.searchKeywords,
    ["serum", "chống nắng", "dưỡng ẩm"],
  ].filter((k): k is string[] => Array.isArray(k) && k.length > 0);
  try {
    for (const keywords of keywordSets) {
      matchedProducts = await recommendProductsForSkin(keywords, finalType);
      if (matchedProducts.length >= 3) break;
    }
  } catch (dbErr) {
    console.error("RAG search failed for skin analysis:", dbErr);
  }

  const apparentAge = await apparentAgePromise;
  const skinAgeCalc = apparentAge != null
    ? estimateSkinAge(apparentAge, prediction?.measured ?? null, prediction?.conditions)
    : null;

  // Độ dầu / độ ẩm suy ra từ xác suất của model (ghi đè số của Gemini); độ dầu ưu tiên mức dầu model v3 chấm
  const modelMetrics = typeProbs ? metricsFromProbabilities(typeProbs) : null;
  const modelOiliness = oilinessFromScore(prediction?.oilScore);
  if (modelMetrics && modelOiliness != null) modelMetrics.oiliness = modelOiliness;
  const metrics = {
    ...(geminiReport?.metrics || {
      moisture: 50,
      oiliness: 50,
      texture: profile?.texture ?? 50,
      pigmentation: 50,
      sensitivity: profile?.sensitivity ?? 50,
    }),
    ...(modelMetrics || {}),
    ...(assessment?.metrics || {}),
  };

  // "Vấn đề da" lấy từ chính kết quả đo trên ảnh (để không mâu thuẫn với điểm từng tình trạng);
  // chỉ dùng câu của Gemini khi không có số đo
  const concerns = assessment
    ? measuredConcerns(assessment.conditions, metrics.moisture)
    : geminiReport?.concerns || profile?.concerns || [];

  return {
    overallScore: assessment?.overallScore ?? geminiReport?.overallScore ?? null,
    skinAge: skinAgeCalc?.skinAge ?? geminiReport?.skinAge ?? null,
    skinAgeDetail: skinAgeCalc
      ? skinAgeCalc.detail
      : geminiReport?.skinAge != null
        ? "Ước lượng nhanh từ ảnh."
        : "Chưa ước tính được tuổi da lúc này.",
    skinAgeReason: skinAgeCalc?.reason ?? null,
    warning,
    aiAvailable: prediction != null,
    skinType: skinTypeLabel || geminiReport?.skinType || "Chưa xác định",
    skinTypeSource,
    skinTypeDetail: geminiReport?.skinTypeDetail || profile?.detail || "",
    concerns,
    metrics,
    aiModel: prediction
      ? {
        skinType: prediction.skinType,
        label: SKIN_CLASS_LABEL[prediction.skinType],
        confidence: prediction.confidence,
        probabilities: prediction.probabilities,
        oilScore: prediction.oilScore ?? null,
        testAccuracy: prediction.model?.test_acc,
        measured: prediction.measured ?? null,
        conditions: prediction.conditions ?? null,
        faceDetected: prediction.faceDetected,
      }
      : null,
    conditions: assessment?.conditions || geminiReport?.conditions || [],
    summary: geminiReport?.summary || profile?.summary || "",
    routineAdvice: geminiReport?.routineAdvice || profile?.routine || { morning: [], evening: [] },
    recommendedProducts: matchedProducts
  };
}

/** Vấn đề da từ kết quả đo: các tình trạng không ở mức "Tốt", nặng nhất trước; thêm "thiếu ẩm" khi độ ẩm thấp. */
function measuredConcerns(
  conditions: Array<{ name: string; severity: string; score: number }>,
  moisture: number
): string[] {
  const out = conditions
    .filter((c) => c.severity !== "Tốt")
    .sort((a, b) => a.score - b.score)
    .map((c) => `${c.name} (${c.severity.toLowerCase()})`);
  if (moisture < 45) out.push("Da thiếu ẩm");
  return out.length ? out.slice(0, 5) : ["Chưa thấy vấn đề đáng kể trên ảnh"];
}

// Sản phẩm không dùng cho da mặt hoặc là phụ kiện -> không gợi ý trong báo cáo soi da
const NOT_FACE_CARE = /tóc|gội|dầu xả|ủ tóc|cơ thể|body|tắm|bông tẩy trang|bông trang điểm|nước hoa|xịt thơm|son |son$|móng|mascara|kẻ mắt|chì kẻ|phấn mắt|cọ /i;
// Sản phẩm ghi rõ cho loại da khác -> loại; ghi đúng loại da / mọi loại da -> ưu tiên
const CONFLICT: Record<SkinClass, RegExp | null> = {
  dry: /da dầu|kiềm dầu|dầu mụn/i,
  normal: /da dầu mụn/i,
  oily: /da khô/i,
  combination: null,
};
const MATCH: Record<SkinClass, RegExp> = {
  dry: /da khô|dưỡng ẩm|cấp ẩm|mọi loại da/i,
  normal: /da thường|mọi loại da/i,
  oily: /da dầu|kiềm dầu|mụn/i,
  combination: /hỗn hợp|kiềm dầu|mọi loại da/i,
};

/**
 * Tìm sản phẩm cho báo cáo soi da: mỗi từ khóa tìm riêng (để có nhiều loại sản phẩm, không bị 1 loại chiếm hết),
 * bỏ sản phẩm không phải chăm sóc da mặt và sản phẩm ghi cho loại da khác, ưu tiên sản phẩm đúng loại da.
 */
async function recommendProductsForSkin(keywords: string[], skinType: SkinClass | null, limit = 6, perKeyword = 2) {
  const picked = new Map<string, any>();
  for (const kw of [...new Set(keywords.map((k) => k.trim()).filter(Boolean))].slice(0, 5)) {
    const found = await searchProductsForRAG({
      intent: "product_recommendation",
      skinType: null,
      concern: null,
      searchKeywords: [kw],
      budgetMin: null,
      budgetMax: null,
    });
    const ok = found.filter((p) => {
      const text = `${p.name} ${p.category ?? ""}`;
      if (NOT_FACE_CARE.test(text)) return false;
      const conflict = skinType ? CONFLICT[skinType] : null;
      return !(conflict && conflict.test(p.name) && !(skinType && MATCH[skinType].test(p.name)));
    });
    if (skinType) ok.sort((a, b) => Number(MATCH[skinType].test(b.name)) - Number(MATCH[skinType].test(a.name)));
    let added = 0;
    for (const p of ok) {
      if (picked.size >= limit || added >= perKeyword) break;
      if (!picked.has(p.id)) {
        picked.set(p.id, p);
        added++;
      }
    }
    if (picked.size >= limit) break;
  }
  return [...picked.values()];
}
