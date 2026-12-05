import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getOrderDetail } from "@/lib/store";
import { prisma } from "@/lib/prisma";
import { OrderDetailClient } from "@/components/account/order-detail";
import type { AddressData } from "@/components/account/order-detail";
import type { ExistingReview } from "@/components/account/order-item-review";
import { REVIEW_EDIT_DAYS, REVIEW_WINDOW_DAYS, addDays, daysUntil } from "@/lib/reviews-shared";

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

  const productIds = [
    ...new Set(
      (order.items ?? [])
        .map((it: { productId?: unknown }) => it.productId)
        .filter((v): v is string | number | bigint => v != null && v !== "")
        .map((v) => String(v)),
    ),
  ];
  const [myReviews, orderDates] = await Promise.all([
    productIds.length
      ? prisma.review.findMany({
          where: { userId: user.id, productId: { in: productIds.map((v) => BigInt(v)) } },
          orderBy: { createdAt: "desc" },
          select: { id: true, productId: true, rating: true, title: true, body: true, status: true, reply: true, createdAt: true },
        })
      : [],
    prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      select: { deliveredAt: true, updatedAt: true, placedAt: true },
    }),
  ]);
  const reviews: Record<string, ExistingReview> = {};
  for (const r of myReviews) {
    const key = r.productId.toString();
    if (reviews[key]) continue;
    reviews[key] = {
      id: r.id.toString(),
      rating: r.rating,
      title: r.title,
      body: r.body,
      status: r.status,
      reply: r.reply,
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
      editDaysLeft: r.createdAt ? daysUntil(addDays(r.createdAt, REVIEW_EDIT_DAYS)) : 0,
    };
  }
  // Hạn đánh giá: 30 ngày kể từ ngày giao (đơn cũ chưa có ngày giao thì lấy ngày cập nhật)
  const deliveredOn = orderDates?.deliveredAt ?? orderDates?.updatedAt ?? orderDates?.placedAt ?? null;
  const reviewDaysLeft = deliveredOn ? daysUntil(addDays(deliveredOn, REVIEW_WINDOW_DAYS)) : null;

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
          reviews={reviews}
          reviewDaysLeft={reviewDaysLeft}
        />
      </div>
    </div>
  );
}
