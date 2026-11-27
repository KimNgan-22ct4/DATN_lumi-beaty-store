"use client";

import { useActionState, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Plus, Minus } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  updateCartItemAction,
  removeCartItemAction,
  type CommerceActionResult,
} from "@/app/actions/commerce";
import { formatCurrency, imageUrl } from "@/lib/utils";
import { useToast } from "@/components/ui/toast-provider";

type CartItem = {
  id: bigint;
  productName: string;
  quantity: number;
  lineTotal: bigint;
  unitPrice: bigint;
  variantName: string | null;
  product: { slug: string; images: { path: string }[] };
};

type MiniCartProps = {
  items: CartItem[];
  subTotal: bigint;
  onClose: () => void;
};

function MiniCartItemRow({ item }: { item: CartItem }) {
  const { success: toastSuccess, error: toastError } = useToast();
  const router = useRouter();

  // Báo kết quả ngay khi máy chủ trả về (hàng này có thể biến mất ngay sau đó), rồi tải lại dữ liệu giỏ;
  // giỏ mini vẫn mở, không chuyển trang
  const run = (action: (fd: FormData) => Promise<CommerceActionResult>) =>
    async (_s: CommerceActionResult | null, formData: FormData) => {
      const r = await action(formData);
      if (!r.ok) toastError(r.message);
      else if (r.message) toastSuccess(r.message);
      if (r.ok) router.refresh();
      return r;
    };

  const [, updateAction, updatePending] = useActionState(run(updateCartItemAction), null);
  const [, removeAction, removePending] = useActionState(run(removeCartItemAction), null);

  const img = imageUrl(item.product.images[0]?.path);

  return (
    <div className="mini-cart__item">
      <Link
        href={`/product/${item.product.slug}`}
        className="mini-cart__img"
        style={{ position: "relative" }}
      >
        {img ? (
          <Image src={img} alt={item.productName} fill sizes="80px" />
        ) : null}
      </Link>
      <div className="mini-cart__meta">
        <Link
          href={`/product/${item.product.slug}`}
          className="mini-cart__name"
        >
          {item.productName}
        </Link>
        {item.variantName ? (
          <span className="mini-cart__variant">{item.variantName}</span>
        ) : null}
        <div className="mini-cart__footer">
          <form action={updateAction} className="mini-cart__qty">
            <input type="hidden" name="itemId" value={item.id.toString()} />
            <button
              type="submit"
              name="quantity"
              value={item.quantity - 1}
              aria-label={item.quantity <= 1 ? "Giảm về 0 và xóa khỏi giỏ" : "Giảm số lượng"}
              className="mini-cart__qty-btn"
              disabled={updatePending}
            >
              <Minus size={12} />
            </button>
          </form>
          <span className="mini-cart__qty-num">{item.quantity}</span>
          <form action={updateAction} className="mini-cart__qty">
            <input type="hidden" name="itemId" value={item.id.toString()} />
            <button
              type="submit"
              name="quantity"
              value={item.quantity + 1}
              className="mini-cart__qty-btn"
              disabled={updatePending}
            >
              <Plus size={12} />
            </button>
          </form>
          <span className="mini-cart__price">
            {formatCurrency(item.lineTotal)}
          </span>
        </div>
      </div>
      <form action={removeAction} className="mini-cart__remove">
        <input type="hidden" name="itemId" value={item.id.toString()} />
        <button
          type="submit"
          aria-label="Xóa"
          disabled={removePending}
        >
          <X size={14} />
        </button>
      </form>
    </div>
  );
}

export function MiniCart({ items, subTotal, onClose }: MiniCartProps) {
  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const [mounted, setMounted] = useState(false);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  if (!mounted) {
    return null;
  }

  return createPortal(
    <div className="mini-cart-overlay" onClick={onClose} aria-hidden>
      <div
        className="mini-cart"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Giỏ hàng"
        aria-modal
      >
        <div className="mini-cart__header">
          <h2 className="mini-cart__title">
            Giỏ hàng <span className="mini-cart__count">({totalQty})</span>
          </h2>
          <button className="mini-cart__close" onClick={onClose} aria-label="Đóng giỏ hàng">
            <X size={20} />
          </button>
        </div>

        <div className="mini-cart__items">
          {items.length === 0 ? (
            <div className="mini-cart__empty">
              <p>Giỏ hàng trống</p>
              <Link href="/shop" className="btn-secondary" onClick={onClose}>
                Tiếp tục mua
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <MiniCartItemRow key={item.id.toString()} item={item} />
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="mini-cart__footer-bar">
            <div className="mini-cart__subtotal">
              <span>Tạm tính</span>
              <strong>{formatCurrency(subTotal)}</strong>
            </div>
            <Link href="/cart" className="btn-primary" onClick={onClose}>
              Xem giỏ hàng &amp; thanh toán
            </Link>
            <Link href="/checkout" className="btn-secondary" onClick={onClose}>
              Mua ngay
            </Link>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
