import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserWithAddress } from "@/lib/auth";
import { getCartData } from "@/lib/store";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Logo } from "@/components/layout/logo";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Thanh toán — Lumi Beauty" };

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; code?: string; orderId?: string }>;
}) {
  const user = await getCurrentUser();
  const [userData, cart, params] = user
    ? await Promise.all([getUserWithAddress(user.id), getCartData(), searchParams])
    : await Promise.all([Promise.resolve(null), getCartData(), searchParams]);

  const defaultAddress = userData?.defaultAddr ?? null;
  const paymentStatus = params.payment;
  const paymentCode = params.code;
  const orderIdParam = params.orderId;

  if (!paymentStatus && (!cart || cart.items.length === 0)) {
    redirect("/cart");
  }

  let paidOrder = null;
  if (paymentStatus === "success" && orderIdParam) {
    try {
      paidOrder = await prisma.order.findUnique({
        where: { id: BigInt(orderIdParam) },
        include: { items: true },
      });
    } catch (err) {
      console.error("[CheckoutPage] Failed to fetch paid order:", err);
    }
  }

  const mockCart = cart || {
    id: 0n,
    items: [],
    subTotal: 0n,
    discountTotal: 0n,
    grandTotal: 0n,
    couponCode: null
  };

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
          cart={mockCart}
          paymentStatus={paymentStatus ?? null}
          paymentErrorCode={paymentCode ?? null}
          paidOrder={paidOrder}
        />
      </div>
    </div>
  );
}
