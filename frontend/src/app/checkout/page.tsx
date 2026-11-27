import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getUserWithAddress } from "@/lib/auth";
import { getCartData } from "@/lib/store";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Logo } from "@/components/layout/logo";

export const metadata = { title: "Thanh toán — Lumi Beauty" };

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  const [userData, cart] = user
    ? await Promise.all([getUserWithAddress(user.id), getCartData()])
    : await Promise.all([Promise.resolve(null), getCartData()]);

  const defaultAddress = userData?.defaultAddr ?? null;

  // Không chuyển về /cart khi giỏ trống: ngay sau khi đặt hàng, giỏ đã chuyển thành đơn và trang này được tải lại;
  // nếu chuyển trang thì khách không thấy màn hình "Đặt hàng thành công". Form tự hiện thông báo giỏ trống
  // khi khách mở trang lúc chưa có sản phẩm.
  const formCart = cart ?? { id: 0n, items: [], subTotal: 0n, discountTotal: 0n, grandTotal: 0n, couponCode: null };

  return (
    <div className="checkout-page">
      <header className="checkout-page__header">
        <div className="checkout-page__header-inner">
          <Link href="/" className="checkout-page__logo" aria-label="Lumi Beauty">
            <Logo href={null} />
          </Link>
          <nav className="checkout-page__crumb" aria-label="Breadcrumb">
            <Link href="/cart">Giỏ hàng</Link>
            <span aria-hidden> / </span>
            <span>Thanh toán</span>
          </nav>
        </div>
      </header>

      <div className="checkout-page__body">
        <CheckoutForm
          user={user ? { name: user.name, email: user.email, phone: user.phone } : null}
          defaultAddress={defaultAddress}
          cart={formCart}
        />
      </div>
    </div>
  );
}
