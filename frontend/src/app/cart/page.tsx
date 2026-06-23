import Link from "next/link";
import { getCartData } from "@/lib/store";
import { formatCurrency } from "@/lib/utils";
import { CartCouponSection } from "@/components/cart/cart-coupon-section";
import { CartItemRow } from "@/components/cart/cart-item-row";

export const metadata = { title: "Giỏ hàng — Lumi Beauty" };

export default async function CartPage() {
  const cart = await getCartData();

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-shell cart-page">
        <header className="cart-page__masthead">
          <h1 className="cart-page__title">Giỏ hàng</h1>
        </header>
        <div className="cart-page__empty">
          <div className="cart-page__empty-icon" aria-hidden>🛒</div>
          <h2 className="cart-page__empty-title">Giỏ hàng trống</h2>
          <p className="cart-page__empty-sub">
            Khám phá cửa hàng và thêm sản phẩm yêu thích vào giỏ hàng.
          </p>
          <Link href="/shop" className="btn-primary">
            Tiếp tục mua sắm
          </Link>
        </div>
      </div>
    );
  }

  const subTotal = BigInt(cart.subTotal);
  const discountTotal = BigInt(cart.discountTotal);
  const SHIPPING_THRESHOLD = 500_000n;
  const FREE_SHIPPING = subTotal >= SHIPPING_THRESHOLD;
  const shipping = FREE_SHIPPING ? 0n : 50_000n;
  const orderTotal = subTotal - discountTotal + shipping;

  return (
    <div className="container-shell cart-page">
      <header className="cart-page__masthead">
        <h1 className="cart-page__title">Giỏ hàng</h1>
        <nav className="cart-page__crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden> / </span>
          <span>Giỏ hàng</span>
        </nav>
      </header>

      <div className="cart-page__layout">
        <section className="cart-page__items" aria-label="Danh sách sản phẩm">
          <div className="cart-items-header">
            <span>Sản phẩm</span>
            <span>Giá</span>
            <span>Số lượng</span>
            <span>Tổng</span>
          </div>

          {cart.items.map((item) => (
            <CartItemRow
              key={item.id.toString()}
              item={{
                id: item.id,
                productName: item.productName,
                variantName: item.variantName,
                sku: item.sku,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                lineTotal: item.lineTotal,
                product: {
                  slug: item.product.slug,
                  stockStatus: item.product.stockStatus ?? "instock",
                  images: item.product.images,
                },
                variant: item.variant
                  ? { stockStatus: item.variant.stockStatus }
                  : null,
              }}
            />
          ))}

          <div className="cart-items-actions">
            <Link href="/shop" className="btn-secondary btn-secondary--sm">
              ← Tiếp tục mua
            </Link>
          </div>
        </section>

        <aside className="cart-page__summary" aria-label="Tóm tắt đơn hàng">
          <h2 className="cart-summary__title">Đơn hàng</h2>

          <div className="cart-summary__lines">
            <div className="cart-summary__line">
              <span>Tạm tính ({cart.items.reduce((s, i) => s + i.quantity, 0)} sản phẩm)</span>
              <span>{formatCurrency(subTotal)}</span>
            </div>
            {discountTotal > 0 ? (
              <div className="cart-summary__line cart-summary__line--discount">
                <span>Giảm giá {cart.couponCode ? `(${cart.couponCode})` : ""}</span>
                <span>−{formatCurrency(discountTotal)}</span>
              </div>
            ) : null}
            <div className="cart-summary__line">
              <span>Vận chuyển</span>
              <span>
                {FREE_SHIPPING ? (
                  <span className="cart-summary__free-ship">Miễn phí</span>
                ) : (
                  <span>{formatCurrency(shipping)}</span>
                )}
              </span>
            </div>
            {!FREE_SHIPPING ? (
              <div className="cart-summary__ship-note">
                Mua thêm {formatCurrency(SHIPPING_THRESHOLD - subTotal)} để được miễn phí vận chuyển
              </div>
            ) : null}
          </div>

          <div className="cart-summary__total">
            <span>Tổng cộng</span>
            <span className="cart-summary__total-price">{formatCurrency(orderTotal)}</span>
          </div>
          <p className="cart-summary__vat">Giá đã bao gồm VAT (nếu có)</p>

          <div className="cart-summary__coupon">
            <CartCouponSection appliedCode={cart.couponCode} />
          </div>

          <Link href="/checkout" className="btn-primary btn-primary--full">
            Tiến hành thanh toán
          </Link>

          <div className="cart-summary__trust">
            <div className="cart-trust-row">
              <span className="cart-trust-icon" aria-hidden>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              </span>
              <span>Thanh toán an toàn, bảo mật</span>
            </div>
            <div className="cart-trust-row">
              <span className="cart-trust-icon" aria-hidden>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
              </span>
              <span>Đổi trả trong 30 ngày</span>
            </div>
            <div className="cart-trust-row">
              <span className="cart-trust-icon" aria-hidden>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 18H3c-.6 0-1-.4-1-1V7c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v11"/>
                  <path d="M14 9h4l4 4v4c0 .6-.4 1-1 1h-2"/>
                  <circle cx="7" cy="18" r="2"/>
                  <path d="M15 18H9"/>
                  <circle cx="17" cy="18" r="2"/>
                </svg>
              </span>
              <span>Giao hàng nhanh toàn quốc</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
