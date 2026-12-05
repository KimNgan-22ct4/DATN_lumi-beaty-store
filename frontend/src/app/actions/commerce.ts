"use server";

import { revalidatePath } from "next/cache";
import { ensureGuestToken, getCurrentUser } from "@/lib/auth";
import {
  findOrCreateCart,
  findOrCreateWishlist,
  recalculateCart,
  resolveVariantForProduct,
  checkVariantStock,
} from "@/lib/commerce";
import { prisma } from "@/lib/prisma";
import { checkReviewContent, getReviewEligibility } from "@/lib/reviews";
import { REVIEW_EDIT_DAYS, canEditReview } from "@/lib/reviews-shared";

async function ownerContext() {
  const user = await getCurrentUser();
  if (user) {
    return { userId: user.id, guestToken: null as string | null };
  }

  return { userId: null as bigint | null, guestToken: await ensureGuestToken() };
}

async function applyCouponOnCart(
  cartId: bigint,
  couponCode: string,
  userId?: bigint | null,
) {
  const coupon = await prisma.coupon.findUnique({
    where: { code: couponCode.toUpperCase() },
  });

  if (!coupon) return { ok: false, message: "Mã giảm giá không tồn tại." };
  if (!coupon.isActive) return { ok: false, message: "Mã giảm giá đã hết hiệu lực." };
  if (coupon.startsAt && coupon.startsAt > new Date()) {
    return { ok: false, message: "Mã giảm giá chưa có hiệu lực." };
  }
  if (coupon.endsAt && coupon.endsAt < new Date()) {
    return { ok: false, message: "Mã giảm giá đã hết hạn." };
  }

  if (coupon.usageLimit != null) {
    const totalUsed = await prisma.couponUsage.count({
      where: { couponId: coupon.id },
    });
    if (totalUsed >= coupon.usageLimit) {
      return { ok: false, message: "Mã giảm giá đã hết lượt sử dụng." };
    }
  }

  if (coupon.usageLimitPerUser != null) {
    if (!userId) {
      return {
        ok: false,
        message: "Vui lòng đăng nhập để sử dụng mã giảm giá này.",
      };
    }
    const userUsed = await prisma.couponUsage.count({
      where: { couponId: coupon.id, userId },
    });
    if (userUsed >= coupon.usageLimitPerUser) {
      return {
        ok: false,
        message: `Bạn đã dùng mã này ${coupon.usageLimitPerUser} lần (đã đạt giới hạn).`,
      };
    }
  }

  const cart = await prisma.cart.findUnique({ where: { id: cartId } });
  if (!cart) return { ok: false, message: "Không tìm thấy giỏ hàng." };

  const subTotal = Number(cart.subTotal);
  if (coupon.minSubtotal && subTotal < Number(coupon.minSubtotal)) {
    const min = Number(coupon.minSubtotal).toLocaleString("vi-VN");
    return { ok: false, message: `Đơn hàng tối thiểu ${min}đ để dùng mã này.` };
  }

  let discount = 0n;
  if (coupon.type === "fixed") {
    discount = coupon.value;
  } else {
    const pct = Number(coupon.value); // stored as percent * 100
    discount = BigInt(Math.floor((subTotal * pct) / 10000));
  }
  if (coupon.maxDiscount && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }
  if (discount > cart.subTotal) discount = cart.subTotal;

  await prisma.cart.update({
    where: { id: cartId },
    data: { couponCode: coupon.code, discountTotal: discount },
  });

  await recalculateCart(cartId);
  return { ok: true, message: `Áp dụng thành công! Giảm ${Number(discount).toLocaleString("vi-VN")}đ.` };
}

export type CommerceActionResult =
  | { ok: true; message?: string; redirectTo?: string }
  | { ok: false; message: string };

export async function applyCouponAction(formData: FormData): Promise<CommerceActionResult> {
  const { userId, guestToken } = await ownerContext();
  if (!userId && !guestToken) return { ok: false, message: "Vui lòng đăng nhập." };

  const couponCode = String(formData.get("couponCode") ?? "").trim().toUpperCase();
  if (!couponCode) return { ok: false, message: "Vui lòng nhập mã giảm giá." };

  const cart = await findOrCreateCart({ userId, guestToken });
  const result = await applyCouponOnCart(cart.id, couponCode, userId);
  revalidatePath("/cart");

  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: result.message, redirectTo: "/cart" };
}

export async function removeCouponAction(): Promise<CommerceActionResult> {
  const { userId, guestToken } = await ownerContext();
  if (!userId && !guestToken) return { ok: false, message: "Vui lòng đăng nhập." };

  const cart = await findOrCreateCart({ userId, guestToken });
  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponCode: null, discountTotal: 0n },
  });
  await recalculateCart(cart.id);
  revalidatePath("/cart");
  return { ok: true, redirectTo: "/cart" };
}

export async function applyCouponActionJSON(formData: FormData): Promise<{ ok: boolean; message: string }> {
  const { userId, guestToken } = await ownerContext();
  if (!userId && !guestToken) return { ok: false, message: "Vui lòng đăng nhập." };

  const couponCode = String(formData.get("couponCode") ?? "").trim().toUpperCase();
  if (!couponCode) return { ok: false, message: "Vui lòng nhập mã giảm giá." };

  const cart = await findOrCreateCart({ userId, guestToken });
  const result = await applyCouponOnCart(cart.id, couponCode, userId);
  revalidatePath("/cart");
  return result;
}

export async function addToCartAction(formData: FormData): Promise<CommerceActionResult> {
  const productIdRaw = String(formData.get("productId"));
  const variantRaw = String(formData.get("productVariantId") || "");
  const selectedColor = String(formData.get("selectedColor") || "");
  const selectedSize = String(formData.get("selectedSize") || "");
  const quantity = Math.max(1, Number(formData.get("quantity") || 1));
  const returnTo = String(formData.get("returnTo") || "/cart");

  if (!productIdRaw) return { ok: false, message: "Sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);
  const product = await prisma.product.findUnique({
    where: { id: productId },
  });

  if (!product) return { ok: false, message: "Sản phẩm không tồn tại." };

  let variant = await resolveVariantForProduct(
    productId,
    variantRaw ? BigInt(variantRaw) : null,
  );

  if (!variant && (selectedColor || selectedSize)) {
    const allVariants = await prisma.productVariant.findMany({
      where: { productId, isActive: true },
    });
    for (const v of allVariants) {
      if (!v.optionValues || typeof v.optionValues !== "object") continue;
      const ov = v.optionValues as Record<string, unknown>;
      let colorVal = "";
      let sizeVal = "";
      for (const [k, val] of Object.entries(ov)) {
        if (!val) continue;
        const key = k.toLowerCase();
        if (key.includes("màu") || key.includes("color") || key.includes("mau")) {
          if (!colorVal) colorVal = String(val).trim();
        } else if (key.includes("size") || key.includes("kích") || key.includes("cỡ")) {
          if (!sizeVal) sizeVal = String(val).trim();
        }
      }
      const colorMatch = !selectedColor || colorVal === selectedColor;
      const sizeMatch = !selectedSize || sizeVal === selectedSize;
      if (colorMatch && sizeMatch) { variant = v; break; }
    }
  }

  if (!variant) return { ok: false, message: "Sản phẩm không có biến thể nào đang bán." };

  // Stock guard — block add if stock is insufficient
  const stockCheck = await checkVariantStock(variant.id, quantity);
  if (!stockCheck.ok) return { ok: false, message: stockCheck.message };

  const { userId, guestToken } = await ownerContext();
  const cart = await findOrCreateCart({ userId, guestToken });
  const existing = await prisma.cartItem.findFirst({
    where: {
      cartId: cart.id,
      productId,
      productVariantId: variant?.id ?? null,
    },
  });

  const unitPrice = variant?.price ?? product.priceMin ?? 0n;

  if (existing) {
    const nextQuantity = existing.quantity + quantity;
    const existingStockCheck = await checkVariantStock(variant.id, nextQuantity);
    if (!existingStockCheck.ok) {
      return { ok: false, message: existingStockCheck.message };
    }
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: {
        quantity: nextQuantity,
        lineTotal: BigInt(Number(unitPrice) * nextQuantity),
        updatedAt: new Date(),
      },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId,
        productVariantId: variant?.id ?? null,
        productName: product.name,
        variantName: variant?.title ?? null,
        sku: variant?.sku ?? product.sku ?? null,
        quantity,
        unitPrice,
        lineTotal: BigInt(Number(unitPrice) * quantity),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  await recalculateCart(cart.id);
  revalidatePath("/cart");
  revalidatePath("/wishlist");
  return { ok: true, redirectTo: returnTo };
}

/** Dòng giỏ hàng chỉ được sửa / xóa khi thuộc giỏ đang dùng của chính người này (tài khoản hoặc khách vãng lai) */
async function findOwnedCartItem(itemIdRaw: string) {
  if (!/^\d+$/.test(itemIdRaw)) return null;
  const { userId, guestToken } = await ownerContext();
  return prisma.cartItem.findFirst({
    where: {
      id: BigInt(itemIdRaw),
      cart: userId ? { userId, status: "active" } : { guestToken: guestToken ?? "", status: "active" },
    },
  });
}

export async function updateCartItemAction(formData: FormData): Promise<CommerceActionResult> {
  const itemIdRaw = String(formData.get("itemId") ?? "");
  const quantity = Math.floor(Number(formData.get("quantity") ?? 1));

  if (!itemIdRaw || !Number.isFinite(quantity)) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const item = await findOwnedCartItem(itemIdRaw);
  if (!item) return { ok: false, message: "Không tìm thấy sản phẩm trong giỏ hàng." };
  const itemId = item.id;

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
    await recalculateCart(item.cartId);
    revalidatePath("/cart");
    return { ok: true, message: `Đã xóa “${item.productName}” khỏi giỏ hàng.` };
  }

  if (item.productVariantId) {
    const stockCheck = await checkVariantStock(item.productVariantId, quantity);
    if (!stockCheck.ok) return { ok: false, message: stockCheck.message };
  }

  await prisma.cartItem.update({
    where: { id: itemId },
    data: {
      quantity,
      lineTotal: BigInt(Number(item.unitPrice) * quantity),
      updatedAt: new Date(),
    },
  });

  await recalculateCart(item.cartId);
  revalidatePath("/cart");
  return { ok: true, redirectTo: "/cart" };
}

export async function removeCartItemAction(formData: FormData): Promise<CommerceActionResult> {
  const itemIdRaw = String(formData.get("itemId") ?? "");
  if (!itemIdRaw) return { ok: false, message: "ID sản phẩm không hợp lệ." };

  const item = await findOwnedCartItem(itemIdRaw);
  if (!item) return { ok: false, message: "Không tìm thấy sản phẩm trong giỏ hàng." };

  await prisma.cartItem.delete({ where: { id: item.id } });
  await recalculateCart(item.cartId);
  revalidatePath("/cart");
  return { ok: true, message: `Đã xóa “${item.productName}” khỏi giỏ hàng.` };
}

export async function addToWishlistAction(formData: FormData): Promise<CommerceActionResult> {
  const productIdRaw = String(formData.get("productId"));
  const variantRaw = String(formData.get("productVariantId") || "");
  const returnTo = String(formData.get("returnTo") || "/wishlist");

  if (!productIdRaw) return { ok: false, message: "Sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, message: "Sản phẩm không tồn tại." };

  const variant = await resolveVariantForProduct(
    productId,
    variantRaw ? BigInt(variantRaw) : null,
  );

  const { userId, guestToken } = await ownerContext();
  const wishlist = await findOrCreateWishlist({ userId, guestToken });
  const existing = await prisma.wishlistItem.findFirst({
    where: {
      wishlistId: wishlist.id,
      productId,
      productVariantId: variant?.id ?? null,
    },
  });

  if (!existing) {
    await prisma.wishlistItem.create({
      data: {
        wishlistId: wishlist.id,
        productId,
        productVariantId: variant?.id ?? null,
        quantity: 1,
        addedPrice: variant?.price ?? product.priceMin ?? 0n,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  revalidatePath("/wishlist");
  return { ok: true, redirectTo: returnTo };
}

export async function removeWishlistItemAction(formData: FormData): Promise<CommerceActionResult> {
  const itemIdRaw = String(formData.get("itemId"));
  if (!itemIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const itemId = BigInt(itemIdRaw);
  await prisma.wishlistItem.delete({ where: { id: itemId } }).catch(() => {
    // Item may already be gone — that's fine
  });
  revalidatePath("/wishlist");
  return { ok: true };
}

export async function toggleWishlistAction(
  formData: FormData,
): Promise<{ ok: boolean; added: boolean; itemId?: string; message: string }> {
  const productIdRaw = String(formData.get("productId"));
  const variantRaw = String(formData.get("productVariantId") || "");

  if (!productIdRaw) return { ok: false, added: false, message: "Sản phẩm không hợp lệ." };

  const productId = BigInt(productIdRaw);
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, added: false, message: "Sản phẩm không tồn tại." };

  const variant = await resolveVariantForProduct(
    productId,
    variantRaw ? BigInt(variantRaw) : null,
  );

  const { userId, guestToken } = await ownerContext();
  const wishlist = await findOrCreateWishlist({ userId, guestToken });

  const existing = await prisma.wishlistItem.findFirst({
    where: {
      wishlistId: wishlist.id,
      productId,
      productVariantId: variant?.id ?? null,
    },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    revalidatePath("/wishlist");
    return { ok: true, added: false, message: "Đã xóa khỏi wishlist." };
  } else {
    const item = await prisma.wishlistItem.create({
      data: {
        wishlistId: wishlist.id,
        productId,
        productVariantId: variant?.id ?? null,
        quantity: 1,
        addedPrice: variant?.price ?? product.priceMin ?? 0n,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    revalidatePath("/wishlist");
    return { ok: true, added: true, itemId: item.id.toString(), message: "Đã thêm vào wishlist!" };
  }
}

export async function moveWishlistItemToCartAction(formData: FormData): Promise<CommerceActionResult> {
  const itemIdRaw = String(formData.get("itemId"));
  if (!itemIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const itemId = BigInt(itemIdRaw);
  const wishlistItem = await prisma.wishlistItem.findUnique({
    where: { id: itemId },
    include: { product: true, variant: true },
  });

  if (!wishlistItem) return { ok: false, message: "Sản phẩm không còn trong wishlist." };

  const { userId, guestToken } = await ownerContext();
  const cart = await findOrCreateCart({ userId, guestToken });

  const cartItem = await prisma.cartItem.findFirst({
    where: {
      cartId: cart.id,
      productId: wishlistItem.productId,
      productVariantId: wishlistItem.productVariantId ?? null,
    },
  });

  if (wishlistItem.productVariantId) {
    const finalQty = (cartItem?.quantity ?? 0) + 1;
    const stockCheck = await checkVariantStock(wishlistItem.productVariantId, finalQty);
    if (!stockCheck.ok) return { ok: false, message: stockCheck.message };
  }

  const unitPrice = wishlistItem.variant?.price ?? wishlistItem.product.priceMin ?? 0n;

  if (cartItem) {
    const quantity = cartItem.quantity + 1;
    await prisma.cartItem.update({
      where: { id: cartItem.id },
      data: {
        quantity,
        lineTotal: BigInt(Number(unitPrice) * quantity),
        updatedAt: new Date(),
      },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: wishlistItem.productId,
        productVariantId: wishlistItem.productVariantId,
        productName: wishlistItem.product.name,
        variantName: wishlistItem.variant?.title ?? null,
        sku: wishlistItem.variant?.sku ?? wishlistItem.product.sku ?? null,
        quantity: 1,
        unitPrice,
        lineTotal: unitPrice,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  await recalculateCart(cart.id);
  revalidatePath("/cart");
  return { ok: true, redirectTo: "/cart" };
}

export type ReviewResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

function readReviewForm(formData: FormData) {
  const rating = parseInt(String(formData.get("rating") ?? ""), 10);
  return {
    rating,
    ratingOk: !isNaN(rating) && rating >= 1 && rating <= 5,
    title: String(formData.get("title") ?? "").trim().slice(0, 120),
    body: String(formData.get("body") ?? "").trim().replace(/\s+\n/g, "\n"),
  };
}

function revalidateReviewPages(productSlug?: string | null) {
  if (productSlug) revalidatePath(`/product/${productSlug}`);
  revalidatePath("/account");
  revalidatePath("/admin/reviews");
}

/** Viết đánh giá: chỉ khách đã nhận hàng, trong 30 ngày, nội dung 20–1000 ký tự, qua bộ lọc spam. */
export async function createReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, message: "Vui lòng đăng nhập để đánh giá sản phẩm." };
  }

  const productIdRaw = String(formData.get("productId") ?? "");
  if (!/^\d+$/.test(productIdRaw)) {
    return { ok: false, message: "ID sản phẩm không hợp lệ." };
  }
  const productId = BigInt(productIdRaw);

  const { rating, ratingOk, title, body } = readReviewForm(formData);
  if (!ratingOk) {
    return { ok: false, message: "Vui lòng chọn số sao từ 1 đến 5." };
  }

  const eligibility = await getReviewEligibility(user.id, productId);
  if (!eligibility.ok) return { ok: false, message: eligibility.message };

  const problem = checkReviewContent(body);
  if (problem) return { ok: false, message: problem };

  let slug: string | null = null;
  try {
    const created = await prisma.review.create({
      data: {
        userId: user.id,
        productId,
        rating,
        title: title || null,
        body: body || null,
        status: "approved",
        verified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      select: { product: { select: { slug: true } } },
    });
    slug = created.product.slug;
  } catch (err) {
    console.error("[createReviewAction]", err);
    return { ok: false, message: "Không thể gửi đánh giá. Vui lòng thử lại." };
  }

  revalidateReviewPages(slug);
  return { ok: true, message: "Cảm ơn bạn! Đánh giá đã được đăng lên trang sản phẩm." };
}

/** Sửa đánh giá của chính mình trong 7 ngày đầu (giữ nguyên trạng thái hiển thị). */
export async function updateReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Vui lòng đăng nhập." };

  const reviewIdRaw = String(formData.get("reviewId") ?? "");
  if (!/^\d+$/.test(reviewIdRaw)) return { ok: false, message: "Đánh giá không hợp lệ." };

  const review = await prisma.review.findFirst({
    where: { id: BigInt(reviewIdRaw), userId: user.id },
    select: { id: true, productId: true, createdAt: true, product: { select: { slug: true } } },
  });
  if (!review) return { ok: false, message: "Không tìm thấy đánh giá của bạn." };
  if (!canEditReview(review.createdAt)) {
    return { ok: false, message: `Chỉ được sửa đánh giá trong ${REVIEW_EDIT_DAYS} ngày đầu.` };
  }

  const { rating, ratingOk, title, body } = readReviewForm(formData);
  if (!ratingOk) return { ok: false, message: "Vui lòng chọn số sao từ 1 đến 5." };

  const problem = checkReviewContent(body);
  if (problem) return { ok: false, message: problem };

  await prisma.review.update({
    where: { id: review.id },
    data: {
      rating,
      ...(formData.has("title") ? { title: title || null } : {}),
      body: body || null,
      updatedAt: new Date(),
    },
  });

  revalidateReviewPages(review.product.slug);
  return { ok: true, message: "Đã cập nhật đánh giá." };
}

export type OrderReviewsResult = { ok: true; message: string } | { ok: false; message: string };

function readItemReview(formData: FormData, key: string) {
  const rating = parseInt(String(formData.get(`rating:${key}`) ?? ""), 10);
  return {
    rating,
    ratingOk: !isNaN(rating) && rating >= 1 && rating <= 5,
    body: String(formData.get(`body:${key}`) ?? "").trim(),
  };
}

function checkItemReviews(
  entries: { key: string; label: string }[],
  formData: FormData,
): { ok: true; data: Map<string, { rating: number; body: string }> } | { ok: false; message: string } {
  const data = new Map<string, { rating: number; body: string }>();
  for (const { key, label } of entries) {
    const { rating, ratingOk, body } = readItemReview(formData, key);
    if (!ratingOk) return { ok: false, message: `Vui lòng chọn số sao cho "${label}".` };
    const problem = checkReviewContent(body);
    if (problem) return { ok: false, message: `${label}: ${problem}` };
    data.set(key, { rating, body });
  }
  return { ok: true, data };
}

/**
 * Đánh giá đơn hàng như các sàn TMĐT: mở một lần cho cả đơn,
 * nhưng mỗi sản phẩm có số sao và nội dung riêng.
 */
export async function createOrderReviewsAction(formData: FormData): Promise<OrderReviewsResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Vui lòng đăng nhập để đánh giá." };

  const productIds = [...new Set(formData.getAll("productId").map(String))].filter((v) => /^\d+$/.test(v));
  if (!productIds.length) return { ok: false, message: "Không có sản phẩm nào cần đánh giá." };

  const products = await prisma.product.findMany({
    where: { id: { in: productIds.map((v) => BigInt(v)) } },
    select: { id: true, name: true, slug: true },
  });
  const nameOf = new Map(products.map((p) => [p.id.toString(), p.name]));
  const checked = checkItemReviews(
    productIds.map((id) => ({ key: id, label: nameOf.get(id) ?? "Sản phẩm" })),
    formData,
  );
  if (!checked.ok) return checked;

  // Chỉ lưu cho sản phẩm còn được đánh giá (đã nhận hàng, trong 30 ngày, chưa đánh giá)
  const eligible: bigint[] = [];
  let lastReason = "Không có sản phẩm nào cần đánh giá.";
  for (const id of productIds) {
    const res = await getReviewEligibility(user.id, BigInt(id));
    if (res.ok) eligible.push(BigInt(id));
    else lastReason = res.message;
  }
  if (!eligible.length) return { ok: false, message: lastReason };

  const now = new Date();
  try {
    await prisma.review.createMany({
      data: eligible.map((productId) => {
        const item = checked.data.get(productId.toString())!;
        return {
          userId: user.id,
          productId,
          rating: item.rating,
          body: item.body || null,
          status: "approved",
          verified: true,
          createdAt: now,
          updatedAt: now,
        };
      }),
    });
  } catch (err) {
    console.error("[createOrderReviewsAction]", err);
    return { ok: false, message: "Không thể gửi đánh giá. Vui lòng thử lại." };
  }

  revalidatePath("/account");
  revalidatePath("/admin/reviews");
  for (const p of products) revalidatePath(`/product/${p.slug}`);
  return { ok: true, message: "Cảm ơn bạn! Đánh giá đã được đăng lên trang sản phẩm." };
}

export async function updateOrderReviewsAction(formData: FormData): Promise<OrderReviewsResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Vui lòng đăng nhập." };

  const ids = [...new Set(formData.getAll("reviewId").map(String))].filter((v) => /^\d+$/.test(v));
  const mine = await prisma.review.findMany({
    where: { id: { in: ids.map((v) => BigInt(v)) }, userId: user.id },
    select: { id: true, createdAt: true, product: { select: { name: true, slug: true } } },
  });
  const editable = mine.filter((r) => canEditReview(r.createdAt));
  if (!editable.length) {
    return { ok: false, message: `Chỉ được sửa đánh giá trong ${REVIEW_EDIT_DAYS} ngày đầu.` };
  }

  const checked = checkItemReviews(
    editable.map((r) => ({ key: r.id.toString(), label: r.product.name })),
    formData,
  );
  if (!checked.ok) return checked;

  const now = new Date();
  await prisma.$transaction(
    editable.map((r) => {
      const item = checked.data.get(r.id.toString())!;
      return prisma.review.update({ where: { id: r.id }, data: { rating: item.rating, body: item.body || null, updatedAt: now } });
    }),
  );

  revalidatePath("/account");
  revalidatePath("/admin/reviews");
  for (const r of editable) revalidatePath(`/product/${r.product.slug}`);
  return { ok: true, message: "Đã cập nhật đánh giá." };
}

export type HelpfulResult =
  | { ok: true; voted: boolean; count: number }
  | { ok: false; message: string };

/** Bấm / bỏ "Hữu ích" cho một đánh giá (mỗi người một lượt, không tự bấm cho mình). */
export async function toggleReviewHelpfulAction(reviewIdRaw: string): Promise<HelpfulResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Vui lòng đăng nhập để bình chọn." };
  if (!/^\d+$/.test(reviewIdRaw)) return { ok: false, message: "Đánh giá không hợp lệ." };

  const reviewId = BigInt(reviewIdRaw);
  const review = await prisma.review.findFirst({
    where: { id: reviewId, status: "approved" },
    select: { userId: true },
  });
  if (!review) return { ok: false, message: "Không tìm thấy đánh giá." };
  if (review.userId === user.id) {
    return { ok: false, message: "Bạn không thể bình chọn cho đánh giá của chính mình." };
  }

  const existing = await prisma.reviewHelpfulVote.findUnique({
    where: { reviewId_userId: { reviewId, userId: user.id } },
    select: { id: true },
  });
  if (existing) {
    await prisma.reviewHelpfulVote.delete({ where: { id: existing.id } });
  } else {
    await prisma.reviewHelpfulVote.create({ data: { reviewId, userId: user.id } }).catch(() => null);
  }

  const count = await prisma.reviewHelpfulVote.count({ where: { reviewId } });
  return { ok: true, voted: !existing, count };
}
