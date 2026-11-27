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

  // ── Validate coupon existence & status ──────────────────────────────────
  if (!coupon) return { ok: false, message: "Mã giảm giá không tồn tại." };
  if (!coupon.isActive) return { ok: false, message: "Mã giảm giá đã hết hiệu lực." };
  if (coupon.startsAt && coupon.startsAt > new Date()) {
    return { ok: false, message: "Mã giảm giá chưa có hiệu lực." };
  }
  if (coupon.endsAt && coupon.endsAt < new Date()) {
    return { ok: false, message: "Mã giảm giá đã hết hạn." };
  }

  // ── Validate total usage limit ───────────────────────────────────────────
  if (coupon.usageLimit != null) {
    const totalUsed = await prisma.couponUsage.count({
      where: { couponId: coupon.id },
    });
    if (totalUsed >= coupon.usageLimit) {
      return { ok: false, message: "Mã giảm giá đã hết lượt sử dụng." };
    }
  }

  // ── Validate per-user usage limit (yêu cầu đăng nhập) ──────────────────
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

  // ── Validate minimum subtotal ───────────────────────────────────────────
  const cart = await prisma.cart.findUnique({ where: { id: cartId } });
  if (!cart) return { ok: false, message: "Không tìm thấy giỏ hàng." };

  const subTotal = Number(cart.subTotal);
  if (coupon.minSubtotal && subTotal < Number(coupon.minSubtotal)) {
    const min = Number(coupon.minSubtotal).toLocaleString("vi-VN");
    return { ok: false, message: `Đơn hàng tối thiểu ${min}đ để dùng mã này.` };
  }

  // ── Tính discount ────────────────────────────────────────────────────────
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

  // Try to resolve variant by ID first, then by color+size
  let variant = await resolveVariantForProduct(
    productId,
    variantRaw ? BigInt(variantRaw) : null,
  );

  // If no variant found but color/size provided, search by optionValues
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
    // Also guard when increasing quantity on an existing cart item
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

  // Giảm số lượng về 0 -> bỏ sản phẩm khỏi giỏ và báo cho khách
  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
    await recalculateCart(item.cartId);
    revalidatePath("/cart");
    return { ok: true, message: `Đã xóa “${item.productName}” khỏi giỏ hàng.` };
  }

  // Stock guard — verify requested quantity is available before updating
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

/** Toggle add/remove — used by wishlist button to avoid needing the item ID upfront. */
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

  // Check if this product+variant is already in the cart
  const cartItem = await prisma.cartItem.findFirst({
    where: {
      cartId: cart.id,
      productId: wishlistItem.productId,
      productVariantId: wishlistItem.productVariantId ?? null,
    },
  });

  // Stock guard — check against what the final quantity in cart would be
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

/* ── Create Product Review ─────────────────────────────────────── */

export type ReviewResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

export async function createReviewAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ReviewResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, message: "Vui lòng đăng nhập để đánh giá sản phẩm." };
  }

  const productIdRaw = String(formData.get("productId") ?? "");
  const ratingRaw = String(formData.get("rating") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!productIdRaw || isNaN(Number(productIdRaw))) {
    return { ok: false, message: "ID sản phẩm không hợp lệ." };
  }

  const rating = parseInt(ratingRaw, 10);
  if (isNaN(rating) || rating < 1 || rating > 5) {
    return { ok: false, message: "Vui lòng chọn số sao từ 1 đến 5." };
  }

  if (body.length < 10) {
    return { ok: false, message: "Nội dung đánh giá phải có ít nhất 10 ký tự." };
  }

  const productId = BigInt(productIdRaw);

  try {
    await prisma.review.create({
      data: {
        userId: user.id,
        productId,
        rating,
        title: title || null,
        body: body || null,
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  } catch (err) {
    console.error("[createReviewAction]", err);
    return { ok: false, message: "Không thể gửi đánh giá. Vui lòng thử lại." };
  }

  revalidatePath(`/product/${productId}`);
  return { ok: true, message: "Cảm ơn bạn! Đánh giá đã được gửi và đang chờ duyệt." };
}
