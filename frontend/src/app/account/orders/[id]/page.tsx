import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getOrderDetail } from "@/lib/store";
import { OrderDetailClient } from "@/components/account/order-detail";
import type { AddressData } from "@/components/account/order-detail";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Đơn hàng #${id} — Lumi Beauty` };
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/account");

  const { id } = await params;
  const orderId = BigInt(id);

  const order = await getOrderDetail(user.id, orderId);
  if (!order) notFound();

  return (
    <div className="order-detail-page">
      <header className="order-detail-page__masthead">
        <div className="container-shell">
          <Link href="/account?tab=orders" className="order-detail-page__back">
            ← Quay lại đơn hàng
          </Link>
          <div className="order-detail-page__title-row">
            <div>
              <h1 className="order-detail-page__title">
                Đơn hàng #{order.orderNumber}
              </h1>
              <p className="order-detail-page__subtitle">
                Đặt ngày{" "}
                {order.placedAt
                  ? new Intl.DateTimeFormat("vi-VN", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(order.placedAt))
                  : "—"}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-shell order-detail-page__body">
        <OrderDetailClient
          order={{
            ...order,
            billingAddress: order.billingAddress as AddressData | null,
            shippingAddress: order.shippingAddress as AddressData | null,
          }}
        />
      </div>
    </div>
  );
}
