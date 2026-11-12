// Giỏ hàng dùng cho chatbot (giai đoạn 1: thêm / xem / sửa số lượng / xóa ngay trong khung chat).
// Chỉ chạy phía server (route handler). Giá, tồn kho, chủ giỏ hàng luôn lấy từ database — không tin dữ liệu gửi từ trình duyệt.
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ensureGuestToken, getCurrentUser, readGuestToken } from "@/lib/auth";
import { checkVariantStock, findOrCreateCart, recalculateCart } from "@/lib/commerce";

export const FREE_SHIPPING_THRESHOLD = 500_000;
export const MAX_QTY_PER_ITEM = 20;

export type ChatCartItem = {
  id: string;
  productId: string;
  name: string;
  variantName: string | null;
  slug: string;
  image?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type ChatCart = {
  items: ChatCartItem[];
  itemCount: number;
  subTotal: number;
  discountTotal: number;
  /** Còn thiếu bao nhiêu để được miễn phí vận chuyển (0 = đã đủ) */
  freeShippingRemaining: number;
};

export type VariantChoice = {
  productId: string;
  productName: string;
  quantity: number;
  variants: Array<{ id: string; title: string; price: number; inStock: boolean }>;
};

export type ChatCartResult =
  | { ok: true; message: string; cart: ChatCart }
  | { ok: false; message: string; cart?: ChatCart; variantChoice?: VariantChoice };

/** Chủ giỏ: người đã đăng nhập, hoặc khách (guest token trong cookie). create=true thì tạo guest token nếu chưa có. */
async function owner(create: boolean) {
  const user = await getCurrentUser();
  if (user) return { userId: user.id as bigint, guestToken: null as string | null };
  const guestToken = create ? await ensureGuestToken() : await readGuestToken();
  return { userId: null as bigint | null, guestToken: guestToken ?? null };
}

async function findCart(create: boolean) {
  const o = await owner(create);
  if (!o.userId && !o.guestToken) return null;
  if (create) return findOrCreateCart(o);
  return prisma.cart.findFirst({
    where: o.userId ? { userId: o.userId, status: "active" } : { guestToken: o.guestToken!, status: "active" },
    orderBy: { id: "desc" },
  });
}

const emptyCart = (): ChatCart => ({
  items: [], itemCount: 0, subTotal: 0, discountTotal: 0, freeShippingRemaining: FREE_SHIPPING_THRESHOLD,
});

async function summarize(cartId: bigint | null): Promise<ChatCart> {
  if (!cartId) return emptyCart();
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        orderBy: { id: "asc" },
        include: { product: { select: { slug: true, images: { where: { isPrimary: true }, take: 1, select: { path: true } } } } },
      },
    },
  });
  if (!cart) return emptyCart();
  const items: ChatCartItem[] = cart.items.map((it) => ({
    id: it.id.toString(),
    productId: it.productId.toString(),
    name: it.productName,
    variantName: it.variantName,
    slug: it.product.slug,
    image: it.product.images[0]?.path ?? undefined,
    quantity: it.quantity,
    unitPrice: Number(it.unitPrice),
    lineTotal: Number(it.lineTotal),
  }));
  const subTotal = Number(cart.subTotal);
  return {
    items,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    subTotal,
    discountTotal: Number(cart.discountTotal),
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subTotal),
  };
}

export async function getChatCart(): Promise<ChatCart> {
  const cart = await findCart(false);
  return summarize(cart?.id ?? null);
}

/** Thêm sản phẩm. Sản phẩm có nhiều phân loại mà chưa chọn -> trả variantChoice để khách chọn. */
export async function addToChatCart(productIdRaw: string, variantIdRaw: string | null, quantityRaw: number): Promise<ChatCartResult> {
  let productId: bigint;
  try {
    productId = BigInt(productIdRaw);
  } catch {
    return { ok: false, message: "Sản phẩm không hợp lệ." };
  }
  const quantity = Math.min(MAX_QTY_PER_ITEM, Math.max(1, Math.floor(Number(quantityRaw) || 1)));

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] } },
  });
  if (!product || product.status !== "published") return { ok: false, message: "Sản phẩm không tồn tại hoặc đã ngừng bán." };
  if (product.variants.length === 0) return { ok: false, message: "Sản phẩm hiện chưa có phân loại nào đang bán." };

  let variant = variantIdRaw ? product.variants.find((v) => v.id.toString() === variantIdRaw) : undefined;
  if (variantIdRaw && !variant) return { ok: false, message: "Phân loại bạn chọn không còn bán." };

  if (!variant) {
    if (product.variants.length > 1) {
      return {
        ok: false,
        message: `**${product.name}** có ${product.variants.length} phân loại, bạn chọn loại nào?`,
        variantChoice: {
          productId: product.id.toString(),
          productName: product.name,
          quantity,
          variants: product.variants.map((v) => ({
            id: v.id.toString(),
            title: v.title || v.sku || `Loại ${v.id}`,
            price: Number(v.price),
            inStock: v.stockStatus !== "outofstock" && (v.stockQuantity == null || v.stockQuantity > 0),
          })),
        },
      };
    }
    variant = product.variants[0];
  }

  const cart = await findCart(true);
  if (!cart) return { ok: false, message: "Không tạo được giỏ hàng, vui lòng thử lại." };

  const existing = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, productId, productVariantId: variant.id },
  });
  const nextQty = Math.min(MAX_QTY_PER_ITEM, (existing?.quantity ?? 0) + quantity);
  const stock = await checkVariantStock(variant.id, nextQty);
  if (!stock.ok) return { ok: false, message: stock.message, cart: await summarize(cart.id) };

  const unitPrice = variant.price ?? product.priceMin ?? 0n;
  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQty, lineTotal: unitPrice * BigInt(nextQty), updatedAt: new Date() },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId,
        productVariantId: variant.id,
        productName: product.name,
        variantName: variant.title ?? null,
        sku: variant.sku ?? product.sku ?? null,
        quantity: nextQty,
        unitPrice,
        lineTotal: unitPrice * BigInt(nextQty),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }
  await recalculateCart(cart.id);
  revalidatePath("/cart");

  const label = variant.title && product.variants.length > 1 ? `${product.name} (${variant.title})` : product.name;
  return { ok: true, message: `Đã thêm **${label}** × ${quantity} vào giỏ hàng 🛒`, cart: await summarize(cart.id) };
}

/** Tìm dòng giỏ hàng và kiểm tra đúng là của khách đang chat (không cho sửa giỏ của người khác). */
async function ownedItem(itemIdRaw: string) {
  const cart = await findCart(false);
  if (!cart) return null;
  let itemId: bigint;
  try {
    itemId = BigInt(itemIdRaw);
  } catch {
    return null;
  }
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
  return item ? { cart, item } : null;
}

export async function updateChatCartItem(itemIdRaw: string, quantityRaw: number): Promise<ChatCartResult> {
  const found = await ownedItem(itemIdRaw);
  if (!found) return { ok: false, message: "Không tìm thấy sản phẩm này trong giỏ của bạn." };
  const { cart, item } = found;
  const quantity = Math.floor(Number(quantityRaw) || 0);
  if (quantity <= 0) return removeChatCartItem(itemIdRaw);
  const qty = Math.min(MAX_QTY_PER_ITEM, quantity);
  if (item.productVariantId) {
    const stock = await checkVariantStock(item.productVariantId, qty);
    if (!stock.ok) return { ok: false, message: stock.message, cart: await summarize(cart.id) };
  }
  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: qty, lineTotal: item.unitPrice * BigInt(qty), updatedAt: new Date() },
  });
  await recalculateCart(cart.id);
  revalidatePath("/cart");
  return { ok: true, message: `Đã cập nhật **${item.productName}** còn × ${qty}.`, cart: await summarize(cart.id) };
}

export async function removeChatCartItem(itemIdRaw: string): Promise<ChatCartResult> {
  const found = await ownedItem(itemIdRaw);
  if (!found) return { ok: false, message: "Không tìm thấy sản phẩm này trong giỏ của bạn." };
  await prisma.cartItem.delete({ where: { id: found.item.id } });
  await recalculateCart(found.cart.id);
  revalidatePath("/cart");
  return { ok: true, message: `Đã bỏ **${found.item.productName}** khỏi giỏ hàng.`, cart: await summarize(found.cart.id) };
}
