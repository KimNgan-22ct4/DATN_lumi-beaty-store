import type { Post, User } from "@prisma/client";

export type PostWithAuthor = Post & { author: User | null };

const HERO_IMAGES = [
  "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=1200&q=82",
];

const DEFAULT_TAGS_POOL = [
  ["Skincare", "Tips làm đẹp"],
  ["K-Beauty", "Serum"],
  ["Makeup", "Tutorial"],
  ["Chăm sóc da"],
  ["Trending Beauty"],
];

const DEFAULT_CATEGORIES = ["Skincare", "Makeup", "Chăm sóc da", "Beauty Tips"];

function readMetaString(meta: unknown, key: string): string | null {
  if (!meta || typeof meta !== "object") return null;
  const v = (meta as Record<string, unknown>)[key];
  return typeof v === "string" && v.trim() ? v : null;
}

function readMetaStringArray(meta: unknown, key: string): string[] {
  if (!meta || typeof meta !== "object") return [];
  const v = (meta as Record<string, unknown>)[key];
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

/** Hiển thị card tin tức: ưu tiên meta JSON, fallback ổn định theo post.id */
export function getStoryCardDisplay(post: Post & { author?: User | null | null }) {
  const meta = post.meta;
  const idNum = Number(post.id);
  const image =
    readMetaString(meta, "featuredImage") ??
    readMetaString(meta, "image") ??
    readMetaString(meta, "cover") ??
    HERO_IMAGES[idNum % HERO_IMAGES.length]!;

  const tagsFromMeta = readMetaStringArray(meta, "tags");
  const tags =
    tagsFromMeta.length > 0
      ? tagsFromMeta.slice(0, 2)
      : DEFAULT_TAGS_POOL[idNum % DEFAULT_TAGS_POOL.length]!;

  const category =
    readMetaString(meta, "category") ?? DEFAULT_CATEGORIES[idNum % DEFAULT_CATEGORIES.length]!;

  const views = 120 + (idNum % 920);
  const comments = 2 + (idNum % 38);

  const authorName = post.author?.name?.trim() || "Lumi Beauty Editorial";

  return {
    image,
    tags,
    category,
    views,
    comments,
    authorName,
  };
}

const CHUYEN_SLUGS = ["skincare", "makeup", "serum", "sunscreen", "fragrance"] as const;

/** Slug chuyên mục ổn định theo bài (meta.categorySlug hoặc hash id) — dùng lọc sidebar */
export function postChuyenSlug(post: PostWithAuthor): string {
  const fromMeta = readMetaString(post.meta, "categorySlug");
  if (fromMeta) return fromMeta;
  return CHUYEN_SLUGS[Number(post.id) % CHUYEN_SLUGS.length]!;
}

export const STORY_SIDEBAR_CATEGORIES = [
  { label: "Tất cả bài", href: "/stories" },
  { label: "Skincare", href: "/stories?chuyen-muc=skincare" },
  { label: "Makeup", href: "/stories?chuyen-muc=makeup" },
  { label: "Serum & Essence", href: "/stories?chuyen-muc=serum" },
  { label: "Chống nắng", href: "/stories?chuyen-muc=sunscreen" },
  { label: "Nước hoa", href: "/stories?chuyen-muc=fragrance" },
];

export const STORY_POPULAR_TAGS = [
  "Skincare",
  "K-Beauty",
  "Serum",
  "Foundation",
  "Nước hoa",
  "SPF 50+",
  "Chống lão hóa",
  "Dưỡng ẩm",
  "Trang điểm nhẹ",
];
