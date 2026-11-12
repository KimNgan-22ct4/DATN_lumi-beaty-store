/**
 * Đưa ảnh hiện có vào kho ảnh (bảng media_assets). Chạy lại nhiều lần vẫn an toàn.
 *   - Mỗi dòng product_images chưa có media_id -> tạo/gắn MediaAsset theo path
 *   - File trong public/uploads, public/product-images chưa thuộc sản phẩm nào -> ảnh "chưa gắn sản phẩm"
 *   - Ảnh trên máy: đọc kích thước, dung lượng, hash và tạo ảnh thu nhỏ. Không sửa file gốc.
 *   - Ảnh chưa gắn sản phẩm: xếp vào danh mục theo đầu tên file. Không khớp thì ở mục "Khác".
 *
 * Chạy: npm run media:backfill -w backend
 */
import "dotenv/config";
import { createHash } from "crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { prisma } from "../lib/prisma";

const PUBLIC_DIR = path.resolve(process.cwd(), "../frontend/public");
const THUMB_DIR = path.join(PUBLIC_DIR, "uploads", "thumbs");
const IMAGE_DIRS = ["uploads", "product-images"];
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const MIME: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heif: "image/avif",
  gif: "image/gif",
};

// Đầu tên file -> tên danh mục. Lăn/xịt khử mùi, dưỡng thể, sữa tắm... không có danh mục nên không liệt kê.
const CATEGORY_BY_PREFIX: [string, string][] = [
  ["chong-nang-serum-", "Kem chống nắng"],
  ["gel-sua-chong-nang-", "Kem chống nắng"],
  ["kem-chong-nang-", "Kem chống nắng"],
  ["sua-chong-nang-", "Kem chống nắng"],
  ["tinh-chat-chong-nang-", "Kem chống nắng"],
  ["dung-dich-", "Toner/Nước hoa hồng"],
  ["nuoc-can-bang-", "Toner/Nước hoa hồng"],
  ["kem-duong-", "Kem dưỡng"],
  ["kem-nen-", "Kem nền"],
  ["kem-nhuom-toc-", "Chăm sóc tóc"],
  ["mat-na-", "Mặt nạ"],
  ["mini-son-", "Son môi"],
  ["son-", "Son môi"],
  ["mini-sua-rua-mat-", "Sữa rửa mặt"],
  ["sua-rua-mat-", "Sữa rửa mặt"],
  ["nuoc-tay-trang-", "Nước tẩy trang"],
  ["serum-senka-", "Serum"],
  ["serum-vichy-", "Serum"],
];

const isLocal = (p: string) => p.startsWith("/");

/** Thông tin file trên máy; null nếu file thiếu hoặc không đọc được. */
async function inspect(localPath: string) {
  try {
    const absolute = path.join(PUBLIC_DIR, localPath);
    const bytes = await readFile(absolute);
    const meta = await sharp(bytes).metadata();
    const info = await stat(absolute);
    return {
      bytes,
      modifiedAt: info.mtime,
      sizeBytes: bytes.length,
      width: meta.autoOrient?.width ?? meta.width ?? null,
      height: meta.autoOrient?.height ?? meta.height ?? null,
      mimeType: MIME[meta.format ?? ""] ?? null,
      hash: createHash("sha256").update(bytes).digest("hex"),
    };
  } catch {
    return null;
  }
}

async function makeThumb(bytes: Buffer, name: string) {
  await sharp(bytes)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 75 })
    .toFile(path.join(THUMB_DIR, name));
  return `/uploads/thumbs/${name}`;
}

async function ensureAsset(assetPath: string, alt: string | null, createdAt: Date | null) {
  const existing = await prisma.mediaAsset.findUnique({ where: { path: assetPath } });
  if (existing) return { asset: existing, created: false, missing: false };

  const file = isLocal(assetPath) ? await inspect(assetPath) : null;
  const asset = await prisma.mediaAsset.create({
    data: {
      path: assetPath,
      fileName: decodeURIComponent(assetPath.split("/").pop()?.split("?")[0] ?? assetPath).slice(0, 200),
      alt,
      mimeType: file?.mimeType,
      sizeBytes: file?.sizeBytes,
      width: file?.width,
      height: file?.height,
      hash: file?.hash,
      createdAt: createdAt ?? file?.modifiedAt ?? new Date(),
    },
  });
  if (!file) return { asset, created: true, missing: isLocal(assetPath) };

  const thumbPath = await makeThumb(file.bytes, `m-${asset.id}.webp`).catch(() => null);
  const updated = thumbPath
    ? await prisma.mediaAsset.update({ where: { id: asset.id }, data: { thumbPath } })
    : asset;
  return { asset: updated, created: true, missing: false };
}

async function main() {
  await mkdir(THUMB_DIR, { recursive: true });
  const missing = new Set<string>();

  // 1. Ảnh đang gắn với sản phẩm
  const images = await prisma.productImage.findMany({
    where: { mediaId: null },
    orderBy: { id: "asc" },
    select: { id: true, path: true, alt: true, createdAt: true },
  });
  let created = 0;
  for (const image of images) {
    const result = await ensureAsset(image.path, image.alt, image.createdAt);
    if (result.created) created++;
    if (result.missing) missing.add(image.path);
    await prisma.productImage.update({
      where: { id: image.id },
      data: {
        mediaId: result.asset.id,
        width: result.asset.width,
        height: result.asset.height,
      },
    });
  }

  // 2. File có trên đĩa nhưng chưa thuộc sản phẩm nào
  let orphans = 0;
  for (const dir of IMAGE_DIRS) {
    const entries = await readdir(path.join(PUBLIC_DIR, dir), { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !IMAGE_EXT.test(entry.name)) continue;
      const result = await ensureAsset(`/${dir}/${entry.name}`, null, null);
      if (result.created) orphans++;
    }
  }

  // 3. Xếp ảnh chưa gắn sản phẩm vào danh mục theo tên file
  const categories = await prisma.category.findMany({ select: { id: true, name: true } });
  const unsorted = await prisma.mediaAsset.findMany({
    where: { categoryId: null, productImages: { none: {} }, path: { startsWith: "/product-images/" } },
    select: { id: true, fileName: true },
  });
  let sorted = 0;
  for (const asset of unsorted) {
    const name = CATEGORY_BY_PREFIX.find(([prefix]) => asset.fileName?.startsWith(prefix))?.[1];
    const category = categories.find((c) => c.name === name);
    if (!category) continue;
    await prisma.mediaAsset.update({ where: { id: asset.id }, data: { categoryId: category.id } });
    sorted++;
  }
  console.log(`Ảnh chưa gắn đã xếp danh mục: ${sorted} | còn lại ở mục Khác: ${unsorted.length - sorted}`);

  const total = await prisma.mediaAsset.count();
  const unattached = await prisma.mediaAsset.count({ where: { productImages: { none: {} } } });
  const external = await prisma.mediaAsset.count({ where: { path: { startsWith: "http" } } });
  const size = await prisma.mediaAsset.aggregate({ _sum: { sizeBytes: true } });
  const dupes = await prisma.$queryRaw<{ n: number }[]>`
    SELECT COALESCE(SUM(c - 1), 0)::int AS n
    FROM (SELECT COUNT(*) AS c FROM media_assets WHERE hash IS NOT NULL GROUP BY hash) t`;

  console.log(`Dòng product_images đã liên kết: ${images.length}`);
  console.log(`Tạo mới từ sản phẩm: ${created} | từ file chưa gắn: ${orphans}`);
  console.log(`Tổng trong kho: ${total} | chưa gắn: ${unattached} | link ngoài: ${external}`);
  console.log(`Dung lượng: ${((size._sum.sizeBytes ?? 0) / 1048576).toFixed(1)} MB | ảnh trùng nội dung: ${dupes[0].n}`);
  console.log(`File thiếu trên đĩa: ${missing.size}`, [...missing].slice(0, 10));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
