"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { formatCompactDate, formatCurrency } from "@/lib/utils";

type Order = {
  id: bigint;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  grandTotal: bigint;
  placedAt: Date | null;
  itemCount: number;
};

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "Chờ xử lý", cls: "status-pending" },
    processing: { label: "Đang xử lý", cls: "status-processing" },
    shipped: { label: "Đã gửi", cls: "status-shipped" },
    delivered: { label: "Đã giao", cls: "status-delivered" },
    cancelled: { label: "Đã hủy", cls: "status-cancelled" },
    refunded: { label: "Hoàn tiền", cls: "status-refunded" },
  };
  const { label, cls } = map[status.toLowerCase()] ?? {
    label: status,
    cls: "status-pending",
  };
  return <span className={`order-status ${cls}`}>{label}</span>;
}

export function AccountOrders({
  orders,
  reviewPending = {},
}: {
  orders: Order[];
  reviewPending?: Record<string, number>;
}) {
  const pendingTotal = Object.values(reviewPending).reduce((a, b) => a + b, 0);
  if (!orders.length) {
    return (
      <div className="account-empty">
        <div className="account-empty__icon" aria-hidden>📦</div>
        <h2 className="account-empty__title">Chưa có đơn hàng nào</h2>
        <p className="account-empty__sub">Bắt đầu mua sắm để xem đơn hàng tại đây.</p>
        <Link href="/shop" className="btn-primary">Khám phá cửa hàng</Link>
      </div>
    );
  }

  return (
    <div className="account-orders">
      <div className="account-section-title">
        Đơn hàng của bạn ({orders.length})
      </div>
      {pendingTotal > 0 ? (
        <div className="review-reminder" role="status">
          <Star size={16} aria-hidden />
          <span>
            Bạn có <strong>{pendingTotal} sản phẩm</strong> đã nhận nhưng chưa đánh giá. Mở đơn hàng có nhãn
            “Chờ đánh giá” để chia sẻ trải nghiệm (trong 30 ngày sau khi nhận hàng).
          </span>
        </div>
      ) : null}
      <div className="orders-list">
        {orders.map((order) => (
          <Link
            key={order.id.toString()}
            href={`/account/orders/${order.id}`}
            className="order-card"
          >
            <div className="order-card__top">
              <div>
                <span className="order-card__number">{order.orderNumber}</span>
                <span className="order-card__date">
                  {formatCompactDate(order.placedAt)}
                </span>
              </div>
              <div className="order-card__badges">
                {reviewPending[order.id.toString()] ? (
                  <span className="order-card__review-badge">
                    <Star size={12} aria-hidden /> Chờ đánh giá ({reviewPending[order.id.toString()]})
                  </span>
                ) : null}
                <StatusBadge status={order.status} />
              </div>
            </div>
            <div className="order-card__bottom">
              <span className="order-card__items">
                {order.itemCount} sản phẩm
              </span>
              <span className="order-card__total">
                {formatCurrency(order.grandTotal)}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
