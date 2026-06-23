"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ShoppingCart, Trash2 } from "lucide-react";
import {
  moveWishlistItemToCartAction,
  removeWishlistItemAction,
  type CommerceActionResult,
} from "@/app/actions/commerce";
import { formatCurrency, imageUrl } from "@/lib/utils";

type WishlistItemData = {
  id: bigint;
  product: {
    slug: string;
    name: string;
    priceMin: bigint | null;
    primaryCategory?: { name: string } | null;
    images: { path: string }[];
    variants: { id: bigint }[];
  };
  variant?: { id: bigint } | null;
  addedPrice: bigint | null;
};

function WishlistItemCard({ item }: { item: WishlistItemData }) {
  const [moveState, moveAction, movePending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) =>
      moveWishlistItemToCartAction(formData),
    null,
  );

  const [removeState, removeAction, removePending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) =>
      removeWishlistItemAction(formData),
    null,
  );

  useEffect(() => {
    if (moveState?.ok && moveState.redirectTo) {
      window.location.href = moveState.redirectTo;
    }
  }, [moveState]);

  useEffect(() => {
    if (removeState?.ok && removeState.redirectTo) {
      window.location.href = removeState.redirectTo;
    }
  }, [removeState]);

  const image = imageUrl(item.product.images[0]?.path);
  const _variantId = item.variant?.id ?? item.product.variants[0]?.id;

  return (
    <article className="wishlist-card">
      <Link href={`/product/${item.product.slug}`} className="wishlist-card__media" tabIndex={-1} aria-hidden style={{ position: "relative" }}>
        {image ? (
          <Image src={image} alt="" className="wishlist-card__img" fill sizes="(max-width: 768px) 50vw, 25vw" />
        ) : (
          <div className="wishlist-card__placeholder">Lumi</div>
        )}
      </Link>

      <div className="wishlist-card__body">
        <div className="wishlist-card__info">
          <span className="wishlist-card__category">
            {item.product.primaryCategory?.name ?? "Lumi Beauty"}
          </span>
          <Link href={`/product/${item.product.slug}`} className="wishlist-card__name">
            {item.product.name}
          </Link>
          <span className="wishlist-card__price">
            {formatCurrency(item.addedPrice ?? item.product.priceMin)}
          </span>
        </div>

        {moveState && !moveState.ok ? (
          <div className="wishlist-card__error" role="alert">{moveState.message}</div>
        ) : null}
        {removeState && !removeState.ok ? (
          <div className="wishlist-card__error" role="alert">{removeState.message}</div>
        ) : null}

        <div className="wishlist-card__actions">
          <form action={moveAction}>
            <input type="hidden" name="itemId" value={item.id.toString()} />
            <button
              className="wishlist-action-btn wishlist-action-btn--cart"
              type="submit"
              disabled={movePending}
              aria-label="Chuyển sang giỏ hàng"
              title="Chuyển sang giỏ hàng"
            >
              {movePending ? (
                <svg className="loading-spinner" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
              ) : (
                <ShoppingCart size={15} />
              )}
            </button>
          </form>
          <form action={removeAction}>
            <input type="hidden" name="itemId" value={item.id.toString()} />
            <button
              className="wishlist-action-btn wishlist-action-btn--remove"
              type="submit"
              disabled={removePending}
              aria-label="Xóa khỏi wishlist"
              title="Xóa khỏi wishlist"
            >
              {removePending ? (
                <svg className="loading-spinner" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
              ) : (
                <Trash2 size={15} />
              )}
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}

type WishlistPageClientProps = {
  items: WishlistItemData[];
};

export function WishlistPageClient({ items }: WishlistPageClientProps) {
  if (items.length === 0) {
    return (
      <section className="panel grid gap-4 p-8 text-center">
        <span className="marketing-text">Empty state</span>
        <h2 className="text-2xl font-black uppercase tracking-[-0.04em]">
          Wishlist đang trống
        </h2>
        <p className="section-copy">
          Lưu một vài sản phẩm để màn wishlist trông giống curated list như ảnh mẫu.
        </p>
        <Link href="/shop" className="btn-primary mx-auto">
          Khám phá shop
        </Link>
      </section>
    );
  }

  return (
    <div className="wishlist-grid">
      {items.map((item) => (
        <WishlistItemCard key={item.id.toString()} item={item} />
      ))}
    </div>
  );
}
