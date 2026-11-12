// Nhận diện câu mua hàng trong chat bằng luật (không cần AI): "lấy cái thứ 2", "thêm 2 hộp cái đầu",
// "xem giỏ hàng", "bỏ cái serum". Không khớp chắc chắn -> trả null để chatbot AI trả lời như bình thường.

export type CartIntent =
  | { type: "view" }
  | { type: "add"; productId: string; productName: string; quantity: number }
  | { type: "remove"; query: string }
  | { type: "ask_which"; quantity: number }; // muốn mua nhưng không rõ sản phẩm nào

type HistoryItem = { from?: string; products?: Array<{ id: string; name: string }> };

/** Bỏ dấu tiếng Việt, chữ thường, gom khoảng trắng */
export function normalizeVi(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NUM_WORD: Record<string, number> = {
  mot: 1, nhat: 1, dau: 1, "dau tien": 1, hai: 2, nhi: 2, ba: 3, bon: 4, tu: 4, nam: 5, sau: 6,
};
const UNIT = "(?:cai|hop|tuyp|chai|lo|san pham|sp|goi|mieng|cay|thoi|chiec|set|bo|tub)";
const BUY_VERB = /\b(lay|mua|them|chon|chot|dat|order|cho (?:toi|minh|em|chi|anh))\b/;
const VIEW_CART = /(\b(xem|kiem tra|coi|mo|check)\b.*\bgio\b)|(\bgio hang\b.*\b(co gi|the nao|sao roi|dau)\b)|(^gio hang$)|(\bgio cua (toi|minh|em)\b)/;
const REMOVE_VERB = /\b(bo|xoa|huy|loai|khong lay)\b/;

function lastShownProducts(history: HistoryItem[]) {
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.from === "bot" && h.products && h.products.length) return h.products;
  }
  return [];
}

/** Số thứ tự sản phẩm trong danh sách vừa hiện: "thứ 2", "số 3", "cái đầu", "cái cuối", "cái này" */
function ordinalIndex(t: string, count: number): number | null {
  let m = t.match(/\b(?:thu|so)\s*(\d+|mot|nhat|hai|nhi|ba|bon|tu|nam|sau)\b/);
  if (!m) m = t.match(/\b(?:cai|san pham|sp|mon)\s+(\d+)\b/);
  if (m) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM_WORD[m[1]];
    return n >= 1 && n <= count ? n - 1 : null;
  }
  if (/\b(?:cai|san pham|sp|mon) (?:dau tien|dau)\b/.test(t)) return 0;
  if (/\b(?:cai|san pham|sp|mon) cuoi(?: cung)?\b/.test(t)) return count - 1;
  if (/\b(?:cai|san pham|sp|mon) (?:nay|do)\b/.test(t) && count === 1) return 0;
  return null;
}

/** Số lượng: "2 hộp", "hai cái"; không có -> 1 */
function quantityOf(t: string): number {
  const m = t.match(new RegExp(`\\b(\\d+|mot|hai|ba|bon|nam|sau)\\s+${UNIT}\\b`));
  if (m) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM_WORD[m[1]];
    if (n >= 1 && n <= 20) return n;
  }
  return 1;
}

const STOP = new Set(["cho", "toi", "minh", "em", "lay", "mua", "them", "chot", "cai", "hop", "chai", "vao", "gio", "hang", "san", "pham", "nay", "kem", "voi", "loai", "the", "nhe", "nha", "di", "luon", "duoc", "khong"]);
const tokens = (s: string) => normalizeVi(s).split(" ").filter((w) => w.length >= 3 && !STOP.has(w));

/** Tìm sản phẩm theo tên trong danh sách vừa hiện: cần trùng >= 2 từ đặc trưng và hơn hẳn các sản phẩm khác */
function matchByName(t: string, products: Array<{ id: string; name: string }>) {
  const words = new Set(tokens(t));
  if (words.size < 2) return null;
  const scored = products
    .map((p) => ({ p, score: tokens(p.name).filter((w) => words.has(w)).length }))
    .sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score < 2) return null;
  if (scored[1] && scored[1].score === scored[0].score) return null; // mơ hồ
  return scored[0].p;
}

export function detectCartIntent(message: string, history: HistoryItem[]): CartIntent | null {
  const t = normalizeVi(message);
  if (!t) return null;

  if (VIEW_CART.test(t)) return { type: "view" };

  if (REMOVE_VERB.test(t) && /\b(gio|ra|khoi|di)\b/.test(t)) {
    const query = t.replace(REMOVE_VERB, " ").replace(/\b(ra khoi gio( hang)?|khoi gio( hang)?|ra|di|cai|san pham|giup|toi|minh|em)\b/g, " ").trim();
    return { type: "remove", query };
  }

  if (!BUY_VERB.test(t)) return null;
  const products = lastShownProducts(history);
  const quantity = quantityOf(t);

  if (products.length) {
    const idx = ordinalIndex(t, products.length);
    if (idx != null) return { type: "add", productId: products[idx].id, productName: products[idx].name, quantity };
    // Gọi tên sản phẩm chỉ khi dùng động từ chốt mua rõ ràng ("lấy", "chốt", "thêm ... vào giỏ")
    if (/\b(lay|chot)\b/.test(t) || /\bvao gio\b/.test(t)) {
      const p = matchByName(t, products);
      if (p) return { type: "add", productId: p.id, productName: p.name, quantity };
    }
    if (/\b(vao gio|cai nay|san pham nay|mon nay)\b/.test(t)) {
      // Chỉ đang xem 1 sản phẩm -> "thêm vào giỏ" chính là sản phẩm đó
      if (products.length === 1) return { type: "add", productId: products[0].id, productName: products[0].name, quantity };
      return { type: "ask_which", quantity };
    }
  }
  return null;
}

const ORDER_VERB = /\b(dat hang|dat mua|dat giup|dat cho|dat|mua|order|chot don|chot|lay)\b/;
// Câu hỏi / so sánh / xin tư vấn chung -> không tự đặt
const NOT_ORDER = /\b(nen mua|co nen|bao nhieu|gia bao|the nao|nhu nao|o dau|tot khong|co tot|so sanh|khac gi|review|loai nao|cai nao|goi y|tu van)\b/;

/**
 * Khách nói rõ muốn đặt / mua MỘT sản phẩm cụ thể ("giúp tôi đặt hàng Sữa Rửa Mặt Hoa Hồng Cấp Ẩm", "mua 2 hộp X").
 * Trả sản phẩm khớp tên rõ ràng nhất trong danh sách vừa tìm; mơ hồ (nhiều sản phẩm gần giống) -> null.
 */
export function pickOrderedProduct<T extends { id: string; name: string }>(message: string, products: T[]) {
  const t = normalizeVi(message);
  if (!ORDER_VERB.test(t) || NOT_ORDER.test(t) || !products.length) return null;
  const words = new Set(tokens(t));
  if (words.size < 2) return null;
  const scored = products
    .map((p) => {
      const nameTokens = [...new Set(tokens(p.name))];
      const hit = nameTokens.filter((w) => words.has(w)).length;
      return { p, hit, cover: nameTokens.length ? hit / nameTokens.length : 0 };
    })
    .sort((a, b) => b.hit - a.hit || b.cover - a.cover);
  const best = scored[0];
  const second = scored[1];
  // Cần trùng >= 3 từ đặc trưng và phủ >= 60% tên (hoặc trùng >= 4 từ với tên dài), đồng thời hơn hẳn sản phẩm đứng sau
  if (!((best.hit >= 3 && best.cover >= 0.6) || best.hit >= 4)) return null;
  if (second && best.hit - second.hit < 2) return null;
  return { product: best.p, quantity: quantityOf(t) };
}

/** Tìm dòng giỏ hàng khớp với câu "bỏ cái serum" */
export function matchCartItem<T extends { name: string; variantName: string | null }>(query: string, items: T[]): T | null {
  if (items.length === 1 && !query) return items[0];
  const words = new Set(tokens(query));
  if (!words.size) return null;
  const scored = items
    .map((it) => ({ it, score: tokens(`${it.name} ${it.variantName ?? ""}`).filter((w) => words.has(w)).length }))
    .sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score === 0) return null;
  if (scored[1] && scored[1].score === scored[0].score) return null;
  return scored[0].it;
}
