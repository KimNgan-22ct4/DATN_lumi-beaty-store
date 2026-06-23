"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { productSchema, categorySchema } from "@/lib/validation";

const SKINCARE_BRANDS = [
  "CeraVe", "Torriden", "Bioderma", "Vichy", "La Roche-Posay", "Hada Labo",
  "Skin1004", "Simple", "Some By Mi", "Neutrogena", "Embryolisse", "Belif",
  "d'Alba", "AHC", "Olay", "Garnier"
];
const MAKEUP_BRANDS = [
  "3CE", "Romand", "Focallure", "Judydoll", "Carslan", "Florasis", "Bbia",
  "Colorkey", "Into You", "Out Of Office", "Perfect Diary", "Veecci",
  "Funny Elves", "Maybelline", "Chanel", "Dior", "YSL", "Clio", "TFIT",
  "Forencos", "The Saem"
];

async function validateProductBrandCategory(
  brand: string,
  primaryCategoryId: bigint | null,
): Promise<{ ok: boolean; message?: string }> {
  if (!brand || !primaryCategoryId) return { ok: true };

  const isSkincareBrand = SKINCARE_BRANDS.includes(brand);
  const isMakeupBrand = MAKEUP_BRANDS.includes(brand);

  if (!isSkincareBrand && !isMakeupBrand) return { ok: true };

  const category = await prisma.category.findUnique({
    where: { id: primaryCategoryId },
    include: { parent: true },
  });

  if (!category) return { ok: true };

  const slug = category.slug.toLowerCase();
  const parentSlug = category.parent?.slug?.toLowerCase() ?? "";

  const isSkincareCategory = slug === "skincare" || parentSlug === "skincare";
  const isMakeupCategory = slug === "makeup" || parentSlug === "makeup";

  if (isSkincareBrand && isMakeupCategory) {
    return {
      ok: false,
      message: `Thương hiệu Chăm sóc da "${brand}" không thể gán cho danh mục Trang điểm "${category.name}".`,
    };
  }

  if (isMakeupBrand && isSkincareCategory) {
    return {
      ok: false,
      message: `Thương hiệu Trang điểm "${brand}" không thể gán cho danh mục Chăm sóc da "${category.name}".`,
    };
  }

  return { ok: true };
}

function productDetailMetaFromForm(formData: FormData) {
  return {
    volume: String(formData.get("meta_volume") ?? "").trim(),
    skinType: String(formData.get("meta_skinType") ?? "").trim(),
    origin: String(formData.get("meta_origin") ?? "").trim(),
    benefits: String(formData.get("meta_benefits") ?? "").trim(),
    ingredients: String(formData.get("meta_ingredients") ?? "").trim(),
    howToUse: String(formData.get("meta_howToUse") ?? "").trim(),
  };
}

export type AdminProductResult =
  | { ok: true; productId: bigint; slug: string; images: unknown[]; message?: string }
  | { ok: false; message: string };

/** ── Create product ──────────────────────────────────────────────────── */
export async function createProductAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminProductResult> {
  await requireAdmin();

  const parsed = productSchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") ?? "",
    sku: formData.get("sku") ?? "",
    type: formData.get("type") ?? "variable",
    status: formData.get("status") ?? "draft",
    primaryCategoryId: formData.get("primaryCategoryId") ?? "",
    excerpt: formData.get("excerpt") ?? "",
    description: formData.get("description") ?? "",
    priceMin: formData.get("priceMin") ?? "0",
    priceMax: formData.get("priceMax") ?? "0",
    compareAtPriceMin: formData.get("compareAtPriceMin") ?? "",
    compareAtPriceMax: formData.get("compareAtPriceMax") ?? "",
    stockStatus: formData.get("stockStatus") ?? "instock",
    trackInventory: formData.get("trackInventory") ?? "0",
    isFeatured: formData.get("isFeatured") ?? "0",
    isActive: formData.get("isActive") ?? "1",
    metaTitle: formData.get("metaTitle") ?? "",
    metaDescription: formData.get("metaDescription") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  // Check slug uniqueness
  const existing = await prisma.product.findUnique({ where: { slug: data.slug } });
  if (existing) {
    return { ok: false, message: `Slug "${data.slug}" đã được sử dụng.` };
  }

  const priceMin = BigInt(Math.max(0, Math.floor(Number(data.priceMin))));
  const priceMax = data.priceMax ? BigInt(Math.max(0, Math.floor(Number(data.priceMax)))) : null;
  const compareAtMin = data.compareAtPriceMin
    ? BigInt(Math.max(0, Math.floor(Number(data.compareAtPriceMin))))
    : null;
  const compareAtMax = data.compareAtPriceMax
    ? BigInt(Math.max(0, Math.floor(Number(data.compareAtPriceMax))))
    : null;
  const primaryCategoryId = data.primaryCategoryId ? BigInt(data.primaryCategoryId) : null;

  const metaColorsRaw = String(formData.get("meta_colors") ?? "[]");
  const metaSizesRaw = String(formData.get("meta_sizes") ?? "[]");
  let metaColors: string[] = [];
  let metaSizes: string[] = [];
  try { metaColors = JSON.parse(metaColorsRaw); } catch { metaColors = []; }
  try { metaSizes = JSON.parse(metaSizesRaw); } catch { metaSizes = []; }
  if (!Array.isArray(metaColors)) metaColors = [];
  if (!Array.isArray(metaSizes)) metaSizes = [];

  const brand = String(formData.get("brand") ?? "").trim();
  const detailMeta = productDetailMetaFromForm(formData);
  const validation = await validateProductBrandCategory(brand, primaryCategoryId);
  if (!validation.ok) {
    return { ok: false, message: validation.message || "Thương hiệu không phù hợp với danh mục." };
  }

  try {
    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug: data.slug,
        sku: data.sku || null,
        type: data.type,
        status: data.status,
        primaryCategoryId,
        excerpt: data.excerpt || null,
        description: data.description || null,
        priceMin,
        priceMax,
        compareAtPriceMin: compareAtMin,
        compareAtPriceMax: compareAtMax,
        stockStatus: data.stockStatus,
        trackInventory: data.trackInventory === "1",
        isFeatured: data.isFeatured === "1",
        isActive: data.isActive === "1",
        metaTitle: data.metaTitle || null,
        metaDescription: data.metaDescription || null,
        meta: { colors: metaColors, sizes: metaSizes, brand, ...detailMeta },
        publishedAt: data.status === "published" ? new Date() : null,
      },
    });

    // Sync CategoryProduct mapping
    if (primaryCategoryId) {
      await prisma.categoryProduct.create({
        data: {
          productId: product.id,
          categoryId: primaryCategoryId,
        },
      });
    }

    // Automatically create default product variant
    const stockQtyRaw = String(formData.get("stockQuantity") ?? "").trim();
    const stockQuantity = stockQtyRaw ? parseInt(stockQtyRaw, 10) : null;
    const volume = String(formData.get("meta_volume") ?? "").trim();
    const variantTitle = volume || "Mặc định";
    const optionValues = volume ? { dung_tich: volume } : {};

    await prisma.productVariant.create({
      data: {
        productId: product.id,
        title: variantTitle,
        sku: data.sku || null,
        optionValues,
        price: priceMin,
        compareAtPrice: compareAtMin,
        stockQuantity,
        stockStatus: data.stockStatus,
        isDefault: true,
        isActive: true,
      },
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin");
    return { ok: true, productId: product.id, slug: product.slug, images: [] };
  } catch (err) {
    console.error("[createProductAction]", err);
    return { ok: false, message: "Không thể tạo sản phẩm. Vui lòng thử lại." };
  }
}
export async function updateProductAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminProductResult> {
  await requireAdmin();

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!productIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);

  const parsed = productSchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") ?? "",
    sku: formData.get("sku") ?? "",
    type: formData.get("type") ?? "variable",
    status: formData.get("status") ?? "draft",
    primaryCategoryId: formData.get("primaryCategoryId") ?? "",
    excerpt: formData.get("excerpt") ?? "",
    description: formData.get("description") ?? "",
    priceMin: formData.get("priceMin") ?? "0",
    priceMax: formData.get("priceMax") ?? "0",
    compareAtPriceMin: formData.get("compareAtPriceMin") ?? "",
    compareAtPriceMax: formData.get("compareAtPriceMax") ?? "",
    stockStatus: formData.get("stockStatus") ?? "instock",
    trackInventory: formData.get("trackInventory") ?? "0",
    isFeatured: formData.get("isFeatured") ?? "0",
    isActive: formData.get("isActive") ?? "1",
    metaTitle: formData.get("metaTitle") ?? "",
    metaDescription: formData.get("metaDescription") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  // Check slug uniqueness (excluding this product)
  const existing = await prisma.product.findFirst({
    where: { slug: data.slug, id: { not: productId } },
  });
  if (existing) {
    return { ok: false, message: `Slug "${data.slug}" đã được sử dụng.` };
  }

  const priceMin = BigInt(Math.max(0, Math.floor(Number(data.priceMin))));
  const priceMax = data.priceMax ? BigInt(Math.max(0, Math.floor(Number(data.priceMax)))) : null;
  const compareAtMin = data.compareAtPriceMin
    ? BigInt(Math.max(0, Math.floor(Number(data.compareAtPriceMin))))
    : null;
  const compareAtMax = data.compareAtPriceMax
    ? BigInt(Math.max(0, Math.floor(Number(data.compareAtPriceMax))))
    : null;
  const primaryCategoryId = data.primaryCategoryId ? BigInt(data.primaryCategoryId) : null;

  const metaColorsRaw = String(formData.get("meta_colors") ?? "[]");
  const metaSizesRaw = String(formData.get("meta_sizes") ?? "[]");
  let metaColors: string[] = [];
  let metaSizes: string[] = [];
  try { metaColors = JSON.parse(metaColorsRaw); } catch { metaColors = []; }
  try { metaSizes = JSON.parse(metaSizesRaw); } catch { metaSizes = []; }
  if (!Array.isArray(metaColors)) metaColors = [];
  if (!Array.isArray(metaSizes)) metaSizes = [];

  const brand = String(formData.get("brand") ?? "").trim();
  const detailMeta = productDetailMetaFromForm(formData);
  const validation = await validateProductBrandCategory(brand, primaryCategoryId);
  if (!validation.ok) {
    return { ok: false, message: validation.message || "Thương hiệu không phù hợp với danh mục." };
  }

  try {
    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        name: data.name,
        slug: data.slug,
        sku: data.sku || null,
        type: data.type,
        status: data.status,
        primaryCategoryId,
        excerpt: data.excerpt || null,
        description: data.description || null,
        priceMin,
        priceMax,
        compareAtPriceMin: compareAtMin,
        compareAtPriceMax: compareAtMax,
        stockStatus: data.stockStatus,
        trackInventory: data.trackInventory === "1",
        isFeatured: data.isFeatured === "1",
        isActive: data.isActive === "1",
        metaTitle: data.metaTitle || null,
        metaDescription: data.metaDescription || null,
        meta: { colors: metaColors, sizes: metaSizes, brand, ...detailMeta },
        publishedAt: data.status === "published" ? new Date() : null,
      },
    });

    // Sync CategoryProduct mapping
    await prisma.categoryProduct.deleteMany({
      where: { productId },
    });
    if (primaryCategoryId) {
      await prisma.categoryProduct.create({
        data: {
          productId,
          categoryId: primaryCategoryId,
        },
      });
    }

    // Sync default ProductVariant
    const stockQtyRaw = String(formData.get("stockQuantity") ?? "").trim();
    const stockQuantity = stockQtyRaw ? parseInt(stockQtyRaw, 10) : null;
    const volume = String(formData.get("meta_volume") ?? "").trim();
    const variantTitle = volume || "Mặc định";
    const optionValues = volume ? { dung_tich: volume } : {};

    const defaultVariant = await prisma.productVariant.findFirst({
      where: { productId, isDefault: true },
    });

    if (defaultVariant) {
      await prisma.productVariant.update({
        where: { id: defaultVariant.id },
        data: {
          title: variantTitle,
          optionValues,
          price: priceMin,
          compareAtPrice: compareAtMin,
          stockQuantity,
          stockStatus: data.stockStatus,
        },
      });
    } else {
      await prisma.productVariant.create({
        data: {
          productId,
          title: variantTitle,
          sku: data.sku || null,
          optionValues,
          price: priceMin,
          compareAtPrice: compareAtMin,
          stockQuantity,
          stockStatus: data.stockStatus,
          isDefault: true,
          isActive: true,
        },
      });
    }

    // Sync price ranges
    await syncProductPriceRange(productId);

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${product.id}`);
    revalidatePath("/admin");
    return { ok: true, productId: product.id, slug: product.slug, images: [] };
  } catch (err) {
    console.error("[updateProductAction]", err);
    return { ok: false, message: "Không thể cập nhật sản phẩm. Vui lòng thử lại." };
  }
}

/** ── Delete product ──────────────────────────────────────────────────── */
export async function deleteProductAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminProductResult> {
  await requireAdmin();

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!productIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Get all variant IDs
      const variants = await tx.productVariant.findMany({
        where: { productId },
        select: { id: true }
      });
      const variantIds = variants.map((v) => v.id);

      // 2. Delete related CartItems
      await tx.cartItem.deleteMany({
        where: {
          OR: [
            { productId },
            { productVariantId: { in: variantIds } }
          ]
        }
      });

      // 3. Delete related WishlistItems
      await tx.wishlistItem.deleteMany({
        where: {
          OR: [
            { productId },
            { productVariantId: { in: variantIds } }
          ]
        }
      });

      // 4. Disconnect OrderItems
      await tx.orderItem.updateMany({
        where: {
          OR: [
            { productId },
            { productVariantId: { in: variantIds } }
          ]
        },
        data: {
          productId: null,
          productVariantId: null
        }
      });

      // 5. Delete reviews
      await tx.review.deleteMany({
        where: { productId }
      });

      // 6. Delete images
      await tx.productImage.deleteMany({
        where: { productId }
      });

      // 7. Delete category mappings
      await tx.categoryProduct.deleteMany({
        where: { productId }
      });

      // 8. Delete tag mappings
      await tx.productTag.deleteMany({
        where: { productId }
      });

      // 9. Delete variants
      await tx.productVariant.deleteMany({
        where: { productId }
      });

      // 10. Delete product
      await tx.product.delete({
        where: { id: productId }
      });
    });
  } catch (err) {
    console.error("[deleteProductAction] Error in transaction:", err);
    return { ok: false, message: "Không thể xóa sản phẩm. Có thể sản phẩm đang được sử dụng." };
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin");
  return { ok: true, productId: BigInt(0), slug: "", images: [] };
}

/* ── Category actions ──────────────────────────────────────────────────────── */

export type AdminCategoryResult =
  | { ok: true; categoryId: bigint; message?: string }
  | { ok: false; message: string };

/** Create a category */
export async function createCategoryAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminCategoryResult> {
  await requireAdmin();

  const parsed = categorySchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") ?? "",
    description: formData.get("description") ?? "",
    parentId: formData.get("parentId") ?? "",
    sortOrder: formData.get("sortOrder") ?? "0",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  const existing = await prisma.category.findUnique({ where: { slug: data.slug } });
  if (existing) {
    return { ok: false, message: `Slug "${data.slug}" đã được sử dụng.` };
  }

  const parentId = data.parentId ? BigInt(data.parentId) : null;
  const sortOrder = parseInt(data.sortOrder, 10) || 0;

  try {
    const category = await prisma.category.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description || null,
        parentId,
        sortOrder,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/categories");
    revalidatePath("/admin");
    return { ok: true, categoryId: category.id };
  } catch (err) {
    console.error("[createCategoryAction]", err);
    return { ok: false, message: "Không thể tạo danh mục. Vui lòng thử lại." };
  }
}

/** Update a category */
export async function updateCategoryAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminCategoryResult> {
  await requireAdmin();

  const categoryIdRaw = String(formData.get("categoryId") ?? "");
  if (!categoryIdRaw) return { ok: false, message: "ID danh mục không hợp lệ." };

  const categoryId = BigInt(categoryIdRaw);

  const parsed = categorySchema.safeParse({
    name: formData.get("name") ?? "",
    slug: formData.get("slug") ?? "",
    description: formData.get("description") ?? "",
    parentId: formData.get("parentId") ?? "",
    sortOrder: formData.get("sortOrder") ?? "0",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  // Prevent setting self as parent
  if (data.parentId && BigInt(data.parentId) === categoryId) {
    return { ok: false, message: "Danh mục không thể là danh mục cha của chính nó." };
  }

  const existing = await prisma.category.findFirst({
    where: { slug: data.slug, id: { not: categoryId } },
  });
  if (existing) {
    return { ok: false, message: `Slug "${data.slug}" đã được sử dụng.` };
  }

  const parentId = data.parentId ? BigInt(data.parentId) : null;
  const sortOrder = parseInt(data.sortOrder, 10) || 0;

  try {
    const category = await prisma.category.update({
      where: { id: categoryId },
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description || null,
        parentId,
        sortOrder,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/categories");
    revalidatePath(`/admin/categories/${category.id}`);
    revalidatePath("/admin");
    return { ok: true, categoryId: category.id };
  } catch (err) {
    console.error("[updateCategoryAction]", err);
    return { ok: false, message: "Không thể cập nhật danh mục. Vui lòng thử lại." };
  }
}

/** Delete a category */
export async function deleteCategoryAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminCategoryResult> {
  await requireAdmin();

  const categoryIdRaw = String(formData.get("categoryId") ?? "");
  if (!categoryIdRaw) return { ok: false, message: "ID danh mục không hợp lệ." };

  const categoryId = BigInt(categoryIdRaw);

  try {
    // Disconnect products referencing this category as primary
    await prisma.product.updateMany({
      where: { primaryCategoryId: categoryId },
      data: { primaryCategoryId: null },
    });

    // Disconnect child categories referencing this category as parent
    await prisma.category.updateMany({
      where: { parentId: categoryId },
      data: { parentId: null },
    });

    await prisma.category.delete({ where: { id: categoryId } });
  } catch (err) {
    console.error("[deleteCategoryAction]", err);
    return {
      ok: false,
      message: "Không thể xóa danh mục. Vui lòng thử lại.",
    };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/admin");
  return { ok: true, categoryId: BigInt(0) };
}

/* ── Variant actions ──────────────────────────────────────────────────────── */

export type VariantResult =
  | { ok: true; variantId: bigint }
  | { ok: false; message: string };

/** Create a product variant */
export async function createVariantAction(
  _prevState: unknown,
  formData: FormData,
): Promise<VariantResult> {
  await requireAdmin();

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!productIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);
  const title = String(formData.get("title") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim();
  const priceRaw = String(formData.get("price") ?? "0");
  const compareAtRaw = String(formData.get("compareAtPrice") ?? "");
  const stockQtyRaw = String(formData.get("stockQuantity") ?? "");
  const stockStatus = String(formData.get("stockStatus") ?? "instock");
  const isDefault = formData.get("isDefault") === "1";
  const optionValuesRaw = String(formData.get("optionValues") ?? "{}");

  const price = BigInt(Math.max(0, Math.floor(Number(priceRaw))));
  const compareAt = compareAtRaw ? BigInt(Math.max(0, Math.floor(Number(compareAtRaw)))) : null;
  const stockQuantity = stockQtyRaw ? parseInt(stockQtyRaw, 10) : null;

  let optionValues: Record<string, string> = {};
  try {
    optionValues = JSON.parse(optionValuesRaw);
  } catch {
    optionValues = {};
  }

  // Validate SKU uniqueness within product
  if (sku) {
    const existing = await prisma.productVariant.findFirst({
      where: { productId, sku },
    });
    if (existing) return { ok: false, message: `SKU "${sku}" đã được sử dụng cho sản phẩm này.` };
  }

  // If this is default, clear other defaults first
  if (isDefault) {
    await prisma.productVariant.updateMany({
      where: { productId },
      data: { isDefault: false },
    });
  }

  try {
    const variant = await prisma.productVariant.create({
      data: {
        productId,
        title: title || null,
        sku: sku || null,
        optionValues,
        price,
        compareAtPrice: compareAt,
        stockQuantity,
        stockStatus,
        isDefault,
        isActive: true,
      },
    });

    // Sync product priceMin/priceMax
    await syncProductPriceRange(productId);

    revalidatePath(`/admin/products/${productId}`);
    return { ok: true, variantId: variant.id };
  } catch (err) {
    console.error("[createVariantAction]", err);
    return { ok: false, message: "Không thể tạo biến thể." };
  }
}

/** Update a variant */
export async function updateVariantAction(
  _prevState: unknown,
  formData: FormData,
): Promise<VariantResult> {
  await requireAdmin();

  const variantIdRaw = String(formData.get("variantId") ?? "");
  if (!variantIdRaw) return { ok: false, message: "ID biến thể không hợp lệ." };

  const variantId = BigInt(variantIdRaw);

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { id: true, productId: true },
  });
  if (!variant) return { ok: false, message: "Biến thể không tồn tại." };

  const sku = String(formData.get("sku") ?? "").trim();
  const priceRaw = String(formData.get("price") ?? "0");
  const compareAtRaw = String(formData.get("compareAtPrice") ?? "");
  const stockQtyRaw = String(formData.get("stockQuantity") ?? "");
  const stockStatus = String(formData.get("stockStatus") ?? "instock");
  const isDefault = formData.get("isDefault") === "1";
  const isActive = formData.get("isActive") === "1";
  const title = String(formData.get("title") ?? "").trim();
  const optionValuesRaw = String(formData.get("optionValues") ?? "{}");

  const price = BigInt(Math.max(0, Math.floor(Number(priceRaw))));
  const compareAt = compareAtRaw ? BigInt(Math.max(0, Math.floor(Number(compareAtRaw)))) : null;
  const stockQuantity = stockQtyRaw ? parseInt(stockQtyRaw, 10) : null;

  let optionValues: Record<string, string> = {};
  try {
    optionValues = JSON.parse(optionValuesRaw);
  } catch {
    optionValues = {};
  }

  if (sku) {
    const existing = await prisma.productVariant.findFirst({
      where: { productId: variant.productId, sku, id: { not: variantId } },
    });
    if (existing) return { ok: false, message: `SKU "${sku}" đã được sử dụng cho sản phẩm này.` };
  }

  if (isDefault) {
    await prisma.productVariant.updateMany({
      where: { productId: variant.productId },
      data: { isDefault: false },
    });
  }

  try {
    await prisma.productVariant.update({
      where: { id: variantId },
      data: {
        title: title || null,
        sku: sku || null,
        optionValues,
        price,
        compareAtPrice: compareAt,
        stockQuantity,
        stockStatus,
        isDefault,
        isActive,
      },
    });

    await syncProductPriceRange(variant.productId);
    revalidatePath(`/admin/products/${variant.productId}`);
    return { ok: true, variantId };
  } catch (err) {
    console.error("[updateVariantAction]", err);
    return { ok: false, message: "Không thể cập nhật biến thể." };
  }
}

/** Delete a variant */
export async function deleteVariantAction(
  _prevState: unknown,
  formData: FormData,
): Promise<VariantResult> {
  await requireAdmin();

  const variantIdRaw = String(formData.get("variantId") ?? "");
  if (!variantIdRaw) return { ok: false, message: "ID biến thể không hợp lệ." };

  const variantId = BigInt(variantIdRaw);

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { id: true, productId: true },
  });
  if (!variant) return { ok: false, message: "Biến thể không tồn tại." };

  try {
    await prisma.productVariant.delete({ where: { id: variantId } });
    await syncProductPriceRange(variant.productId);
    revalidatePath(`/admin/products/${variant.productId}`);
    return { ok: true, variantId: BigInt(0) };
  } catch {
    return { ok: false, message: "Không thể xóa biến thể." };
  }
}

/* ── Product image actions ──────────────────────────────────────────────── */

export type ImageResult =
  | { ok: true; imageId: bigint; path: string }
  | { ok: false; message: string };

/** Add an image record to a product */
export async function addProductImageAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ImageResult> {
  await requireAdmin();

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!productIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);
  const path = String(formData.get("path") ?? "").trim();
  const alt = String(formData.get("alt") ?? "").trim();
  const isPrimary = formData.get("isPrimary") === "1";

  if (!path) return { ok: false, message: "Đường dẫn ảnh không hợp lệ." };

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) return { ok: false, message: "Sản phẩm không tồn tại." };

  // If this image is primary, clear other primary flags
  if (isPrimary) {
    await prisma.productImage.updateMany({
      where: { productId },
      data: { isPrimary: false },
    });
  }

  try {
    // Get next sort order
    const lastImage = await prisma.productImage.findFirst({
      where: { productId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });
    const sortOrder = (lastImage?.sortOrder ?? -1) + 1;

    const image = await prisma.productImage.create({
      data: {
        productId,
        path,
        alt: alt || null,
        isPrimary,
        sortOrder,
        disk: "public",
      },
    });

    revalidatePath(`/admin/products/${productId}`);
    return { ok: true, imageId: image.id, path: image.path };
  } catch (err) {
    console.error("[addProductImageAction]", err);
    return { ok: false, message: "Không thể thêm ảnh." };
  }
}

/** Set image as primary */
export async function setPrimaryImageAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ImageResult> {
  await requireAdmin();

  const imageIdRaw = String(formData.get("imageId") ?? "");
  if (!imageIdRaw) return { ok: false, message: "ID ảnh không hợp lệ." };

  const imageId = BigInt(imageIdRaw);

  const image = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { id: true, productId: true, isPrimary: true },
  });
  if (!image) return { ok: false, message: "Ảnh không tồn tại." };

  if (image.isPrimary) return { ok: true, imageId, path: "" };

  await prisma.productImage.updateMany({
    where: { productId: image.productId },
    data: { isPrimary: false },
  });
  await prisma.productImage.update({
    where: { id: imageId },
    data: { isPrimary: true },
  });

  revalidatePath(`/admin/products/${image.productId}`);
  return { ok: true, imageId, path: "" };
}

/** Delete a product image */
export async function deleteProductImageAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ImageResult> {
  await requireAdmin();

  const imageIdRaw = String(formData.get("imageId") ?? "");
  if (!imageIdRaw) return { ok: false, message: "ID ảnh không hợp lệ." };

  const imageId = BigInt(imageIdRaw);

  const image = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { id: true, productId: true },
  });
  if (!image) return { ok: false, message: "Ảnh không tồn tại." };

  try {
    await prisma.productImage.delete({ where: { id: imageId } });
  } catch {
    return { ok: false, message: "Không thể xóa ảnh." };
  }

  revalidatePath(`/admin/products/${image.productId}`);
  return { ok: true, imageId: BigInt(0), path: "" };
}

/** Recompute product.priceMin / priceMax from its active variants */
async function syncProductPriceRange(productId: bigint) {
  const agg = await prisma.productVariant.aggregate({
    where: { productId, isActive: true },
    _min: { price: true },
    _max: { price: true },
  });
  await prisma.product.update({
    where: { id: productId },
    data: {
      priceMin: agg._min.price ?? null,
      priceMax: agg._max.price ?? null,
    },
  });
}

/* ── Color/Size Meta ──────────────────────────────────────────────────── */

export type ColorSizeMetaResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/** Save product colors & sizes into the meta JSON field */
export async function saveColorSizeMetaAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ColorSizeMetaResult> {
  await requireAdmin();

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!productIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);

  const colorsRaw = String(formData.get("meta_colors") ?? "[]");
  const sizesRaw = String(formData.get("meta_sizes") ?? "[]");

  let colors: string[] = [];
  let sizes: string[] = [];

  try {
    colors = JSON.parse(colorsRaw);
  } catch {
    colors = [];
  }
  try {
    sizes = JSON.parse(sizesRaw);
  } catch {
    sizes = [];
  }

  if (!Array.isArray(colors)) colors = [];
  if (!Array.isArray(sizes)) sizes = [];

  try {
    await prisma.product.update({
      where: { id: productId },
      data: {
        meta: {
          colors,
          sizes,
        },
      },
    });

    revalidatePath(`/admin/products/${productId}`);
    return { ok: true, message: "Đã lưu màu sắc & kích cỡ." };
  } catch (err) {
    console.error("[saveColorSizeMetaAction]", err);
    return { ok: false, message: "Không thể lưu. Vui lòng thử lại." };
  }
}
