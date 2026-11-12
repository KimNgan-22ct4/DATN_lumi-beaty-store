import Link from "next/link";
import { redirect } from "next/navigation";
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

  if (!cart || cart.items.length === 0) {
    redirect("/cart");
  }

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
          cart={cart}
        />
      </div>
    </div>
  );
}
