import { createHash, randomBytes } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MEDIA_MAX_SIZE, MEDIA_UNCATEGORIZED, type MediaCategory, type MediaItem } from "@/lib/media-shared";

export const MEDIA_PAGE_SIZE = 24;

const PUBLIC_DIR = path.join(process.cwd(), "public");
// Khi deploy, ảnh mới tải lên ghi vào ổ bền DATA_DIR (/data) vì thư mục mã nguồn bị thay mỗi lần deploy.
// Ảnh đã có sẵn trong public/uploads vẫn được phục vụ như file tĩnh.
const UPLOAD_BASE_DIR = process.env.DATA_DIR?.trim() || PUBLIC_DIR;
const UPLOAD_PREFIX = "/uploads";
// Chỉ 2 thư mục này chứa ảnh sản phẩm; không bao giờ xóa file ở nơi khác trong public/
const DELETABLE_PREFIXES = ["/uploads/", "/product-images/"];
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "heif"]);
const MAX_SIDE = 2000;
const THUMB_SIDE = 400;

export class MediaError extends Error {}

export const mediaSelect = {
  id: true,
  path: true,
  thumbPath: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  width: true,
  height: true,
  alt: true,
  hash: true,
  categoryId: true,
  createdAt: true,
  uploadedBy: { select: { name: true } },
  productImages: {
    orderBy: { id: "asc" },
    select: {
      id: true,
      isPrimary: true,
      product: {
        select: {
          id: true,
          name: true,
          isActive: true,
          primaryCategory: { select: { name: true } },
          images: {
            where: { isPrimary: false },
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            select: { id: true },
          },
        },
      },
    },
  },
} satisfies Prisma.MediaAssetSelect;

type MediaRow = Prisma.MediaAssetGetPayload<{ select: typeof mediaSelect }>;

export function toMediaItem(row: MediaRow, duplicateOf: string | null = null): MediaItem {
  return {
    id: row.id.toString(),
    path: row.path,
    thumbPath: row.thumbPath ?? row.path,
    fileName: row.fileName ?? row.path.split("/").pop() ?? row.path,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    alt: row.alt,
    external: /^https?:\/\//i.test(row.path),
    createdAt: row.createdAt.toISOString(),
    uploadedBy: row.uploadedBy?.name ?? null,
    categoryId: row.categoryId?.toString() ?? null,
    products: row.productImages.map((image) => ({
      id: image.product.id.toString(),
      name: image.product.name,
      category: image.product.primaryCategory?.name ?? null,
      detailIndex: image.isPrimary
        ? null
        : image.product.images.findIndex((other) => other.id === image.id) + 1,
      isPrimary: image.isPrimary,
      isActive: image.product.isActive,
    })),
    duplicateOf,
  };
}

type MediaCategoryScope = bigint[] | typeof MEDIA_UNCATEGORIZED;

export function mediaWhere(q: string, categoryIds: MediaCategoryScope = []): Prisma.MediaAssetWhereInput {
  const contains = { contains: q, mode: "insensitive" as const };
  return {
    AND: [
      categoryIds === MEDIA_UNCATEGORIZED
        ? { categoryId: null, productImages: { none: { product: { primaryCategoryId: { not: null } } } } }
        : categoryIds.length
          ? {
              OR: [
                { productImages: { some: { product: { primaryCategoryId: { in: categoryIds } } } } },
                {
                  categoryId: { in: categoryIds },
                  productImages: { none: { product: { primaryCategoryId: { not: null } } } },
                },
              ],
            }
          : {},
      q
        ? {
            OR: [
              { fileName: contains },
              { path: contains },
              { category: { name: contains } },
              {
                productImages: {
                  some: {
                    product: {
                      OR: [
                        { name: contains },
                        { sku: contains },
                        { primaryCategory: { name: contains } },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {},
    ],
  };
}

export async function getMediaCategories(): Promise<MediaCategory[]> {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parentId: true },
  });

  return categories
    .filter((category) => category.parentId === null)
    .map((parent) => ({
      id: parent.id.toString(),
      name: parent.name,
      children: categories
        .filter((category) => category.parentId === parent.id)
        .map((child) => ({ id: child.id.toString(), name: child.name, children: [] })),
    }));
}

export function resolveCategoryIds(tree: MediaCategory[], categoryId: string | undefined): MediaCategoryScope {
  if (categoryId === MEDIA_UNCATEGORIZED) return MEDIA_UNCATEGORIZED;
  for (const parent of tree) {
    if (parent.id === categoryId) {
      return [parent, ...parent.children].map((category) => BigInt(category.id));
    }
    if (parent.children.some((child) => child.id === categoryId)) return [BigInt(categoryId!)];
  }
  return [];
}

export async function listMedia(q: string, page: number, categoryIds: MediaCategoryScope = []) {
  const where = mediaWhere(q, categoryIds);
  const total = await prisma.mediaAsset.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / MEDIA_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await prisma.mediaAsset.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (current - 1) * MEDIA_PAGE_SIZE,
    take: MEDIA_PAGE_SIZE,
    select: mediaSelect,
  });

  const hashes = rows.flatMap((row) => (row.productImages.length === 0 && row.hash ? [row.hash] : []));
  const twins = hashes.length
    ? await prisma.mediaAsset.findMany({
        where: { hash: { in: hashes }, productImages: { some: {} } },
        select: { hash: true, productImages: { take: 1, select: { product: { select: { name: true } } } } },
      })
    : [];
  const nameByHash = new Map(twins.map((twin) => [twin.hash, twin.productImages[0].product.name]));

  return {
    items: rows.map((row) =>
      toMediaItem(row, row.productImages.length === 0 ? nameByHash.get(row.hash) ?? null : null),
    ),
    total,
    page: current,
    pageCount,
  };
}

function cleanFileName(name: string) {
  return (name.split(/[\\/]/).pop() ?? "").trim().slice(0, 200) || "anh";
}

/**
 * Lưu ảnh tải lên vào kho: kiểm tra nội dung thật của file, bỏ qua nếu trùng,
 * nén về WebP và tạo ảnh thu nhỏ. Mọi nơi tải ảnh trong Admin đều đi qua hàm này.
 */
export async function saveMediaUpload(file: File, userId: bigint, categoryId: bigint | null = null) {
  if (file.size > MEDIA_MAX_SIZE) throw new MediaError("Dung lượng tối đa 8 MB.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");

  const existing = await prisma.mediaAsset.findFirst({
    where: { hash },
    select: mediaSelect,
  });
  if (existing) return { row: existing, duplicate: true };

  let main: { data: Buffer; info: sharp.OutputInfo };
  let thumb: Buffer;
  try {
    const meta = await sharp(bytes).metadata();
    if (!ALLOWED_FORMATS.has(meta.format ?? "")) {
      throw new MediaError("Chỉ chấp nhận JPEG, PNG, WebP, AVIF.");
    }
    main = await sharp(bytes)
      .rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    thumb = await sharp(bytes)
      .rotate()
      .resize(THUMB_SIDE, THUMB_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();
  } catch (err) {
    if (err instanceof MediaError) throw err;
    throw new MediaError("File không phải ảnh hợp lệ hoặc đã bị hỏng.");
  }

  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.webp`;
  const mainPath = `${UPLOAD_PREFIX}/${name}`;
  const thumbPath = `${UPLOAD_PREFIX}/thumbs/${name}`;

  await mkdir(path.join(UPLOAD_BASE_DIR, UPLOAD_PREFIX, "thumbs"), { recursive: true });
  try {
    await writeFile(path.join(UPLOAD_BASE_DIR, mainPath), main.data);
    await writeFile(path.join(UPLOAD_BASE_DIR, thumbPath), thumb);
    const row = await prisma.mediaAsset.create({
      data: {
        path: mainPath,
        thumbPath,
        fileName: cleanFileName(file.name),
        mimeType: "image/webp",
        sizeBytes: main.info.size,
        width: main.info.width,
        height: main.info.height,
        hash,
        uploadedById: userId,
        categoryId,
      },
      select: mediaSelect,
    });
    return { row, duplicate: false };
  } catch (err) {
    await removeMediaFile(mainPath);
    await removeMediaFile(thumbPath);
    throw err;
  }
}

/** Xóa file ảnh trên đĩa; bỏ qua link ngoài và mọi đường dẫn ngoài thư mục ảnh. */
export async function removeMediaFile(filePath: string | null) {
  if (!filePath) return;
  const normalized = path.posix.normalize(filePath);
  if (!DELETABLE_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return;
  const dirs = UPLOAD_BASE_DIR === PUBLIC_DIR ? [PUBLIC_DIR] : [UPLOAD_BASE_DIR, PUBLIC_DIR];
  for (const dir of dirs) {
    try {
      await unlink(path.join(dir, normalized));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("[removeMediaFile]", filePath, err);
      }
    }
  }
}
