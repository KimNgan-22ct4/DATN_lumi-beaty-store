import { prisma } from "@/lib/prisma";

export async function findOrCreateCart(input: {
  userId?: bigint | null;
  guestToken?: string | null;
}) {
  const where = input.userId
    ? { userId: input.userId, status: "active" }
    : { guestToken: input.guestToken ?? "", status: "active" };

  let cart = await prisma.cart.findFirst({
    where,
    orderBy: { id: "desc" },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        userId: input.userId ?? null,
        guestToken: input.userId ? null : input.guestToken ?? null,
        status: "active",
        currency: "VND",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  return cart;
}

export async function recalculateCart(cartId: bigint) {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    select: { lineTotal: true },
  });

  const subTotal = items.reduce(
    (sum, item) => sum + Number(item.lineTotal ?? 0n),
    0,
  );

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    select: { discountTotal: true },
  });

  const finalGrandTotal = subTotal - Number(cart?.discountTotal ?? 0n);

  return prisma.cart.update({
    where: { id: cartId },
    data: {
      subTotal: BigInt(subTotal),
      grandTotal: BigInt(Math.max(0, finalGrandTotal)),
      updatedAt: new Date(),
    },
  });
}

export async function resolveVariantForProduct(
  productId: bigint,
  productVariantId?: bigint | null,
) {
  if (productVariantId) {
    const variant = await prisma.productVariant.findFirst({
      where: {
        id: productVariantId,
        productId,
        isActive: true,
      },
    });

    if (variant) return variant;
  }

  return prisma.productVariant.findFirst({
    where: {
      productId,
      isActive: true,
    },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });
}

export async function findOrCreateWishlist(input: {
  userId?: bigint | null;
  guestToken?: string | null;
}) {
  const where = input.userId
    ? { userId: input.userId }
    : { guestToken: input.guestToken ?? "" };

  let wishlist = await prisma.wishlist.findFirst({ where });

  if (!wishlist) {
    wishlist = await prisma.wishlist.create({
      data: {
        userId: input.userId ?? null,
        guestToken: input.userId ? null : input.guestToken ?? null,
        currency: "VND",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  return wishlist;
}

export type StockCheckResult =
  | { ok: true }
  | { ok: false; message: string };

/**
 * Check whether a specific quantity is available for a given variant.
 * Returns a human-readable error message if stock is insufficient.
 * Works for both tracked (stockQuantity) and untracked (stockStatus) products.
 */
export async function checkVariantStock(
  variantId: bigint,
  requestedQty: number,
): Promise<StockCheckResult> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: {
      id: true,
      stockQuantity: true,
      stockStatus: true,
      product: { select: { name: true } },
    },
  });

  if (!variant) {
    return { ok: false, message: "Biến thể không tồn tại." };
  }

  if (variant.stockStatus === "outofstock") {
    return { ok: false, message: `${variant.product.name} — hết hàng.` };
  }

  if (variant.stockQuantity != null && variant.stockQuantity < requestedQty) {
    if (variant.stockQuantity === 0) {
      return { ok: false, message: `${variant.product.name} — hết hàng.` };
    }
    return {
      ok: false,
      message: `${variant.product.name} — chỉ còn ${variant.stockQuantity} sản phẩm trong kho.`,
    };
  }

  return { ok: true };
}

/**
 * Validate every item in a cart against current stock levels.
 * Used before order submission to prevent partial failures.
 */
export async function checkCartStock(
  cartId: bigint,
): Promise<StockCheckResult> {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    select: {
      productVariantId: true,
      quantity: true,
      productName: true,
    },
  });

  for (const item of items) {
    if (!item.productVariantId) continue;

    const variant = await prisma.productVariant.findUnique({
      where: { id: item.productVariantId },
      select: { stockQuantity: true, stockStatus: true },
    });

    if (!variant) {
      return { ok: false, message: `${item.productName} — biến thể không tồn tại.` };
    }

    if (variant.stockStatus === "outofstock") {
      return { ok: false, message: `${item.productName} — hết hàng.` };
    }

    if (variant.stockQuantity != null && variant.stockQuantity < item.quantity) {
      if (variant.stockQuantity === 0) {
        return { ok: false, message: `${item.productName} — hết hàng.` };
      }
      return {
        ok: false,
        message: `${item.productName} — chỉ còn ${variant.stockQuantity} trong kho, không đủ số lượng bạn yêu cầu.`,
      };
    }
  }

  return { ok: true };
}

export async function mergeGuestCollectionsToUser(
  userId: bigint,
  guestToken?: string | null,
) {
  if (!guestToken) return;

  const [guestCart, userCart, guestWishlist, userWishlist] = await Promise.all([
    prisma.cart.findFirst({
      where: { guestToken, status: "active" },
      include: { items: true },
    }),
    prisma.cart.findFirst({
      where: { userId, status: "active" },
      include: { items: true },
    }),
    prisma.wishlist.findFirst({
      where: { guestToken },
      include: { items: true },
    }),
    prisma.wishlist.findFirst({
      where: { userId },
      include: { items: true },
    }),
  ]);

  if (guestCart) {
    const targetCart = userCart ?? (await findOrCreateCart({ userId }));
    for (const item of guestCart.items) {
      const existing = await prisma.cartItem.findFirst({
        where: {
          cartId: targetCart.id,
          productId: item.productId,
          productVariantId: item.productVariantId ?? null,
        },
      });

      if (existing) {
        const quantity = existing.quantity + item.quantity;
        await prisma.cartItem.update({
          where: { id: existing.id },
          data: {
            quantity,
            lineTotal: BigInt(Number(existing.unitPrice) * quantity),
            updatedAt: new Date(),
          },
        });
      } else {
        await prisma.cartItem.create({
          data: {
            cartId: targetCart.id,
            productId: item.productId,
            productVariantId: item.productVariantId,
            productName: item.productName,
            variantName: item.variantName,
            sku: item.sku,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
            meta: item.meta ?? undefined,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }
    }

    await prisma.cartItem.deleteMany({ where: { cartId: guestCart.id } });
    await prisma.cart.delete({ where: { id: guestCart.id } });
    await recalculateCart(targetCart.id);
  }

  if (guestWishlist) {
    const targetWishlist = userWishlist ?? (await findOrCreateWishlist({ userId }));
    for (const item of guestWishlist.items) {
      const existing = await prisma.wishlistItem.findFirst({
        where: {
          wishlistId: targetWishlist.id,
          productId: item.productId,
          productVariantId: item.productVariantId ?? null,
        },
      });

      if (!existing) {
        await prisma.wishlistItem.create({
          data: {
            wishlistId: targetWishlist.id,
            productId: item.productId,
            productVariantId: item.productVariantId,
            quantity: item.quantity,
            addedPrice: item.addedPrice,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }
    }

    await prisma.wishlistItem.deleteMany({ where: { wishlistId: guestWishlist.id } });
    await prisma.wishlist.delete({ where: { id: guestWishlist.id } });
  }
}
