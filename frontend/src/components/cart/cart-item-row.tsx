"use client";

import { useActionState } from "react";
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

type CartItemData = {
  id: bigint;
  productName: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  unitPrice: bigint;
  lineTotal: bigint;
  product: {
    slug: string;
    stockStatus: string;
    images: { path: string }[];
  };
  variant: { stockStatus: string } | null;
};

export function CartItemRow({ item }: { item: CartItemData }) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  // Báo kết quả ngay khi máy chủ trả về (vd. "Đã xóa ... khỏi giỏ hàng"): hàng này có thể biến mất ngay sau đó,
  // nên không đợi effect của hàng; rồi tải lại dữ liệu giỏ mà không tải lại cả trang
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
  const outOfStock = item.variant
    ? item.variant.stockStatus !== "instock"
    : item.product.stockStatus !== "instock";

  return (
    <article className="cart-item">
      <div className="cart-item__info">
        <Link href={`/product/${item.product.slug}`} className="cart-item__img" style={{ position: "relative" }}>
          {img ? (
            <Image src={img} alt={item.productName} fill sizes="80px" />
          ) : (
            <div className="cart-item__img-placeholder">Lumi</div>
          )}
        </Link>
        <div className="cart-item__meta">
          <Link href={`/product/${item.product.slug}`} className="cart-item__name">
            {item.productName}
          </Link>
          {item.variantName ? (
            <span className="cart-item__variant">{item.variantName}</span>
          ) : null}
          {item.sku ? (
            <span className="cart-item__sku">SKU: {item.sku}</span>
          ) : null}
          {outOfStock ? (
            <span className="cart-item__stock cart-item__stock--out">Hết hàng</span>
          ) : (
            <span className="cart-item__stock cart-item__stock--in">Còn hàng</span>
          )}
        </div>
      </div>

      <div className="cart-item__price">
        <span className="cart-item__unit-price">
          {formatCurrency(item.unitPrice)}
        </span>
        {item.quantity > 1 ? (
          <span className="cart-item__unit-note">× {item.quantity}</span>
        ) : null}
      </div>

      {/* Quantity controls */}
      <div className="cart-item__qty">
        <form action={updateAction}>
          <input type="hidden" name="itemId" value={item.id.toString()} />
          <button
            type="submit"
            name="quantity"
            value={item.quantity - 1}
            className="cart-item__qty-btn"
            aria-label={item.quantity <= 1 ? "Giảm về 0 và xóa khỏi giỏ" : "Giảm"}
            disabled={updatePending}
          >
            −
          </button>
        </form>
        <span className="cart-item__qty-num">{item.quantity}</span>
        <form action={updateAction}>
          <input type="hidden" name="itemId" value={item.id.toString()} />
          <button
            type="submit"
            name="quantity"
            value={item.quantity + 1}
            className="cart-item__qty-btn"
            aria-label="Tăng"
            disabled={updatePending}
          >
            +
          </button>
        </form>
        <form action={removeAction}>
          <input type="hidden" name="itemId" value={item.id.toString()} />
          <button
            type="submit"
            className="cart-item__remove"
            aria-label="Xóa sản phẩm"
            disabled={removePending}
          >
            ×
          </button>
        </form>
      </div>

      <div className="cart-item__total">
        <span className="cart-item__line-total">
          {formatCurrency(item.lineTotal)}
        </span>
      </div>
    </article>
  );
}
