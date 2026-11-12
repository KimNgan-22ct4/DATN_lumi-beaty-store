"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { removeMediaFile } from "@/lib/media";

export type MediaActionResult = { ok: true; message: string } | { ok: false; message: string };

/** Gắn ảnh trong kho vào sản phẩm; ảnh đã có trong sản phẩm thì bỏ qua. */
export async function attachMediaToProductAction(
  productIdRaw: string,
  mediaIdsRaw: string[],
): Promise<MediaActionResult> {
  await requireAdmin();

  const productId = BigInt(productIdRaw);
  const mediaIds = mediaIdsRaw.map((id) => BigInt(id));

  try {
    const added = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId }, select: { id: true } });
      if (!product) return null;

      const current = await tx.productImage.findMany({
        where: { productId },
        select: { path: true, isPrimary: true, sortOrder: true },
      });
      const assets = await tx.mediaAsset.findMany({ where: { id: { in: mediaIds } } });
      const newAssets = assets.filter((asset) => !current.some((image) => image.path === asset.path));

      let sortOrder = Math.max(-1, ...current.map((image) => image.sortOrder));
      let hasPrimary = current.some((image) => image.isPrimary);
      const now = new Date();
      for (const asset of newAssets) {
        await tx.productImage.create({
          data: {
            productId,
            mediaId: asset.id,
            path: asset.path,
            alt: asset.alt,
            width: asset.width,
            height: asset.height,
            isPrimary: !hasPrimary,
            sortOrder: ++sortOrder,
            disk: "public",
            createdAt: now,
            updatedAt: now,
          },
        });
        hasPrimary = true;
      }
      return newAssets.length;
    });

    if (added === null) return { ok: false, message: "Sản phẩm không tồn tại." };

    revalidatePath(`/admin/products/${productId}`);
    revalidatePath("/admin/media");
    const skipped = mediaIds.length - added;
    return {
      ok: true,
      message: skipped ? `Đã thêm ${added} ảnh, ${skipped} ảnh đã có sẵn trong sản phẩm.` : `Đã thêm ${added} ảnh.`,
    };
  } catch (err) {
    console.error("[attachMediaToProductAction]", err);
    return { ok: false, message: "Không thể thêm ảnh vào sản phẩm." };
  }
}

/** Đổi danh mục của ảnh chưa gắn sản phẩm; để trống thì ảnh về mục "Khác". */
export async function setMediaCategoryAction(idRaw: string, categoryIdRaw: string): Promise<MediaActionResult> {
  await requireAdmin();

  try {
    await prisma.mediaAsset.update({
      where: { id: BigInt(idRaw) },
      data: { categoryId: categoryIdRaw ? BigInt(categoryIdRaw) : null },
    });
  } catch (err) {
    console.error("[setMediaCategoryAction]", err);
    return { ok: false, message: "Không thể đổi danh mục." };
  }

  revalidatePath("/admin/media");
  return { ok: true, message: "Đã đổi danh mục của ảnh." };
}

/**
 * Xóa ảnh khỏi kho và khỏi đĩa. Ảnh đang được dùng phải có xác nhận (confirmed);
 * không cho xóa nếu banner đang dùng hoặc sản phẩm đang bán sẽ không còn ảnh nào.
 */
export async function deleteMediaAction(idRaw: string, confirmed: boolean): Promise<MediaActionResult> {
  await requireAdmin();

  const id = BigInt(idRaw);
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) return { ok: false, message: "Ảnh không tồn tại." };

  const bannerCount = await prisma.banner.count({ where: { image: asset.path } });
  if (bannerCount > 0) {
    return { ok: false, message: `Không thể xóa: ${bannerCount} banner đang dùng ảnh này.` };
  }

  // Tính cả dòng cùng path chưa liên kết mediaId (do script/seed tạo)
  const usages = await prisma.productImage.findMany({
    where: { OR: [{ mediaId: id }, { path: asset.path }] },
    select: {
      id: true,
      productId: true,
      isPrimary: true,
      product: { select: { name: true, isActive: true } },
    },
  });
  if (usages.length > 0 && !confirmed) {
    return { ok: false, message: `Ảnh đang được ${usages.length} sản phẩm sử dụng.` };
  }

  const usageIds = usages.map((usage) => usage.id);
  const replacements = await prisma.productImage.findMany({
    where: { productId: { in: usages.map((usage) => usage.productId) }, id: { notIn: usageIds } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, productId: true },
  });

  const stranded = usages.filter(
    (usage) => usage.product.isActive && !replacements.some((r) => r.productId === usage.productId),
  );
  if (stranded.length > 0) {
    const names = stranded.slice(0, 3).map((usage) => usage.product.name).join(", ");
    return {
      ok: false,
      message: `Không thể xóa: đây là ảnh duy nhất của sản phẩm đang bán (${names}). Hãy thêm ảnh khác cho sản phẩm trước.`,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Ảnh chính bị xóa thì chuyển ảnh kế tiếp của sản phẩm lên làm ảnh chính
      for (const usage of usages.filter((u) => u.isPrimary)) {
        const next = replacements.find((r) => r.productId === usage.productId);
        if (next) await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
      await tx.productImage.deleteMany({ where: { id: { in: usageIds } } });
      await tx.mediaAsset.delete({ where: { id } });
    });
  } catch (err) {
    console.error("[deleteMediaAction]", err);
    return { ok: false, message: "Không thể xóa ảnh." };
  }

  // Xóa file sau khi DB đã xong: nếu lỗi thì chỉ còn file thừa, không có sản phẩm mất ảnh
  await removeMediaFile(asset.path);
  if (asset.thumbPath !== asset.path) await removeMediaFile(asset.thumbPath);

  revalidatePath("/", "layout");
  return { ok: true, message: "Đã xóa ảnh." };
}
