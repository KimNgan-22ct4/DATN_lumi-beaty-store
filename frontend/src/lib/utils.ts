import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatCurrency(
  value: bigint | number | string | null | undefined,
  currency = "VND",
) {
  let amount = 0;
  if (typeof value === "bigint") {
    amount = Number(value);
  } else if (typeof value === "number") {
    amount = value;
  } else if (typeof value === "string") {
    amount = parseFloat(value);
    if (isNaN(amount)) amount = 0;
  }

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactDate(date?: Date | string | null) {
  if (!date) return "";
  const value = typeof date === "string" ? new Date(date) : date;

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);
}

/**
 * Chuẩn hóa URL ảnh từ DB (có thể là URL đầy đủ, đường dẫn tuyệt đối, hoặc relative).
 * - URL http(s) hoặc // → dùng trực tiếp
 * - Bắt đầu bằng / → giữ nguyên (static hoặc proxy)
 * - Còn lại → ghép với NEXT_PUBLIC_MEDIA_BASE_URL hoặc /storage/
 */
export function imageUrl(path?: string | null) {
  if (!path) return null;
  const t = path.trim().replace(/\\/g, "/");
  if (!t) return null;

  if (/^https?:\/\//i.test(t)) return t;
  if (t.startsWith("//")) return `https:${t}`;
  if (t.startsWith("/")) return t;

  const normalized = t.replace(/^\/+/, "");
  const base = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(/\/$/, "") ?? "";
  if (base) return `${base}/${normalized}`;
  return `/storage/${normalized}`;
}

export function discountPercent(
  priceMin: bigint | number | string | null | undefined,
  compareAt: bigint | number | string | null | undefined,
): number | null {
  if (priceMin == null || compareAt == null) return null;
  const p = typeof priceMin === "string" ? parseFloat(priceMin) : Number(priceMin);
  const c = typeof compareAt === "string" ? parseFloat(compareAt) : Number(compareAt);
  if (isNaN(p) || isNaN(c) || c <= p) return null;
  return Math.round(((c - p) / c) * 100);
}

export function excerpt(html?: string | null, max = 140) {
  if (!html) return "";
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (plain.length <= max) return plain;
  return `${plain.slice(0, max).trim()}...`;
}

export function formatOptionTitle(option: unknown) {
  if (!option) return "";
  if (typeof option === "string") return option;
  if (typeof option === "object") {
    return Object.entries(option as Record<string, unknown>)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(" • ");
  }

  return String(option);
}

export function swatchColorsFromVariants(
  variants: Array<{ optionValues?: unknown }>,
  max = 4,
): string[] {
  const nameToHex = (raw: string) => {
    const n = raw.toLowerCase().trim();
    const map: Record<string, string> = {
      đen: "#171717",
      black: "#171717",
      trắng: "#f5f5f5",
      white: "#f5f5f5",
      xám: "#9ca3af",
      gray: "#9ca3af",
      grey: "#9ca3af",
      đỏ: "#dc2626",
      red: "#dc2626",
      xanh: "#2563eb",
      blue: "#2563eb",
      navy: "#1e3a5f",
      vàng: "#ca8a04",
      yellow: "#ca8a04",
      be: "#d4b896",
      beige: "#d4b896",
      nâu: "#78350f",
      brown: "#78350f",
      hồng: "#db2777",
      pink: "#db2777",
      cam: "#ea580c",
      orange: "#ea580c",
      tím: "#7c3aed",
      purple: "#7c3aed",
      "xanh lá": "#16a34a",
      green: "#16a34a",
    };
    if (map[n]) return map[n];
    let h = 0;
    for (let i = 0; i < n.length; i++) h = n.charCodeAt(i) + ((h << 5) - h);
    const hue = Math.abs(h) % 360;
    return `hsl(${hue} 42% 42%)`;
  };

  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of variants) {
    const ov = v.optionValues;
    if (!ov || typeof ov !== "object") continue;
    for (const val of Object.values(ov as Record<string, unknown>)) {
      const s = String(val).trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(nameToHex(s));
      if (out.length >= max) return out;
    }
  }
  return out;
}

// Dữ liệu từ API backend (JSON) trả ngày dạng chuỗi, từ Prisma trả Date -> nhận cả hai
export function isProductNew(publishedAt?: Date | string | null, withinDays = 21) {
  if (!publishedAt) return false;
  const t = new Date(publishedAt).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t < withinDays * 86400000;
}

export function slugify(text: string, max = 80): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, max)
    .replace(/^-+|-+$/g, "");
}
