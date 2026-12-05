"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Package, Truck, CreditCard, User, MapPin } from "lucide-react";
import { formatCurrency, imageUrl } from "@/lib/utils";
import { cancelOrderAction, type AccountActionResult } from "@/app/actions/account";
import { useToast } from "@/components/ui/toast-provider";
import { useRouter } from "next/navigation";
import { OrderInvoice, type InvoiceOrder } from "@/components/order/order-invoice";
import {
  OrderReviewSection,
  type ExistingReview,
  type ReviewableItem,
} from "@/components/account/order-item-review";

export type AddressData = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  countryCode?: string;
};

type OrderItem = {
  id: bigint;
  productId?: bigint | string | null;
  productName: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  unitPrice: bigint;
  lineTotal: bigint;
  product: { slug: string; images: { path: string }[] } | null;
};

type Order = {
  id: bigint;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  subTotal: bigint;
  discountTotal: bigint;
  taxTotal: bigint;
  shippingTotal: bigint;
  grandTotal: bigint;
  couponCode: string | null;
  paymentMethod: string | null;
  paymentMethodLabel: string | null;
  shippingMethod: string | null;
  shippingMethodLabel: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  customerNote: string | null;
  billingAddress: AddressData | null;
  shippingAddress: AddressData | null;
  placedAt: Date | null;
  items: OrderItem[];
};

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  pending: { label: "Chờ xử lý", cls: "badge--yellow" },
  awaiting_payment: { label: "Chờ thanh toán", cls: "badge--orange" },
  processing: { label: "Đang xử lý", cls: "badge--blue" },
  shipped: { label: "Đã giao cho đơn vị vận chuyển", cls: "badge--purple" },
  delivered: { label: "Đã giao", cls: "badge--green" },
  cancelled: { label: "Đã hủy", cls: "badge--gray" },
  refunded: { label: "Hoàn tiền", cls: "badge--gray" },
};

const STATUS_STEPS = [
  { key: "pending", label: "Chờ xử lý" },
  { key: "awaiting_payment", label: "Chờ thanh toán" },
  { key: "processing", label: "Đang xử lý" },
  { key: "shipped", label: "Đã giao" },
  { key: "delivered", label: "Hoàn thành" },
];

const PAYMENT_MAP: Record<string, { label: string; cls: string }> = {
  pending: { label: "Chưa thanh toán", cls: "badge--yellow" },
  paid: { label: "Đã thanh toán", cls: "badge--green" },
  failed: { label: "Thanh toán thất bại", cls: "badge--red" },
  refunded: { label: "Đã hoàn tiền", cls: "badge--gray" },
};

function formatAddress(addr?: AddressData | null): string {
  if (!addr) return "—";
  const parts = [
    addr.firstName + (addr.lastName ? ` ${addr.lastName}` : ""),
    addr.phone,
    addr.addressLine1,
    addr.addressLine2,
    [addr.city, addr.state].filter(Boolean).join(", "),
  ].filter(Boolean);
  return parts.join(", ");
}

function toReviewable(item: OrderItem): ReviewableItem {
  return {
    productId: String(item.productId),
    name: item.productName,
    variant: item.variantName,
    image: imageUrl(item.product?.images[0]?.path) || null,
  };
}

export function OrderDetailClient({
  order,
  reviews = {},
  reviewDaysLeft = null,
}: {
  order: Order;
  reviews?: Record<string, ExistingReview>;
  reviewDaysLeft?: number | null;
}) {
  const router = useRouter();
  const delivered = order.status.toLowerCase() === "delivered" || order.fulfillmentStatus.toLowerCase() === "delivered";
  const reviewableItems: ReviewableItem[] = [];
  const reviewedList: { item: ReviewableItem; review: ExistingReview }[] = [];
  const seenProducts = new Set<string>();
  for (const item of order.items) {
    if (item.productId == null) continue;
    const pid = item.productId.toString();
    if (seenProducts.has(pid)) continue;
    seenProducts.add(pid);
    const r = reviews[pid];
    if (!r || r.status === "rejected") reviewableItems.push(toReviewable(item));
    else reviewedList.push({ item: toReviewable(item), review: r });
  }
  const { success: toastSuccess, error: toastError } = useToast();
  const prevState = useRef<AccountActionResult | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);

  const statusInfo = STATUS_MAP[order.status.toLowerCase()] ?? { label: order.status, cls: "badge--gray" };
  const paymentInfo = PAYMENT_MAP[order.paymentStatus.toLowerCase()] ?? { label: order.paymentStatus, cls: "badge--gray" };

  // Only COD orders in "pending" can be cancelled by user
  const canCancel = order.status.toLowerCase() === "pending";


  const currentStepIdx = STATUS_STEPS.findIndex((s) => s.key === order.status.toLowerCase());

  const [cancelState, cancelAction, isCancelling] = useActionState<
    AccountActionResult,
    FormData
  >(cancelOrderAction, null as unknown as AccountActionResult);

  if (cancelState && cancelState !== prevState.current) {
    prevState.current = cancelState;
    if (cancelState.ok) {
      toastSuccess(cancelState.message ?? "Đơn hàng đã được hủy.");
      router.push("/account?tab=orders");
    } else {
      toastError(cancelState.message);
    }
  }

  const invoiceOrder: InvoiceOrder = {
    orderNumber: order.orderNumber,
    placedAt: order.placedAt,
    customerEmail: order.customerEmail || "",
    customerPhone: order.customerPhone || "",
    shippingAddress: order.shippingAddress,
    billingAddress: order.billingAddress,
    paymentMethod: order.paymentMethod,
    paymentMethodLabel: order.paymentMethodLabel,
    paymentStatus: order.paymentStatus,
    subTotal: order.subTotal,
    discountTotal: order.discountTotal,
    shippingTotal: order.shippingTotal,
    grandTotal: order.grandTotal,
    couponCode: order.couponCode,
    items: (order.items || []).map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
  };

  return (
    <div className="od-layout">
      {showInvoice && (
        <div 
          className="invoice-modal-overlay invoice-no-print" 
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            overflowY: "auto",
            padding: "20px",
          }}
          onClick={() => setShowInvoice(false)}
        >
          <div 
            className="invoice-modal-content" 
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              maxWidth: "640px",
              width: "100%",
              position: "relative",
              padding: "40px 20px 20px 20px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="invoice-close-btn"
              onClick={() => setShowInvoice(false)}
              style={{
                position: "absolute",
                top: "10px",
                right: "15px",
                border: "none",
                background: "none",
                fontSize: "28px",
                cursor: "pointer",
                color: "#be185d",
                fontWeight: "bold",
                zIndex: 10,
              }}
            >
              &times;
            </button>
            <div style={{ maxHeight: "80vh", overflowY: "auto", paddingRight: "5px" }}>
              <OrderInvoice order={invoiceOrder} />
            </div>
          </div>
        </div>
      )}
      <div className="od-main">

        <section className="od-section">
          <h2 className="od-section__title">
            <Package size={16} aria-hidden /> Sản phẩm ({order.items.length})
          </h2>
          <div className="od-items">
            {order.items.map((item) => {
              const img = imageUrl(item.product?.images[0]?.path);
              return (
                <div key={item.id.toString()} className="od-item">
                  <Link
                    href={item.product?.slug ? `/product/${item.product.slug}` : "#"}
                    className="od-item__img"
                    style={{ position: "relative" }}
                  >
                    {img ? (
                      <Image src={img} alt={item.productName} fill sizes="80px" />
                    ) : (
                      <div className="od-item__img-placeholder" />
                    )}
                  </Link>
                  <div className="od-item__info">
                    <Link
                      href={item.product?.slug ? `/product/${item.product.slug}` : "#"}
                      className="od-item__name"
                    >
                      {item.productName}
                    </Link>
                    {item.variantName ? (
                      <span className="od-item__variant">{item.variantName}</span>
                    ) : null}
                    {item.sku ? (
                      <span className="od-item__sku">SKU: {item.sku}</span>
                    ) : null}
                    <div className="od-item__pricing">
                      <span className="od-item__qty">× {item.quantity}</span>
                      <span className="od-item__price">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {delivered ? (
            <div className="od-review-bar">
              <OrderReviewSection
                pendingItems={reviewableItems}
                reviewed={reviewedList}
                daysLeft={reviewDaysLeft}
              />
            </div>
          ) : null}
        </section>

        <div className="od-address-grid">
          {order.shippingAddress && (
            <section className="od-section">
              <h2 className="od-section__title">
                <MapPin size={16} aria-hidden /> Địa chỉ giao hàng
              </h2>
              <p className="od-section__body">{formatAddress(order.shippingAddress)}</p>
            </section>
          )}
          {order.billingAddress && (
            <section className="od-section">
              <h2 className="od-section__title">
                <User size={16} aria-hidden /> Địa chỉ thanh toán
              </h2>
              <p className="od-section__body">{formatAddress(order.billingAddress)}</p>
            </section>
          )}
        </div>

        {order.customerNote && (
          <section className="od-section">
            <h2 className="od-section__title">Ghi chú</h2>
            <p className="od-section__body">{order.customerNote}</p>
          </section>
        )}
      </div>

      <aside className="od-sidebar">
        <div className="od-summary-card">
          <div className="od-timeline">
            {STATUS_STEPS.map((step, idx) => {
              const isActive = idx === currentStepIdx;
              const isPast = idx < currentStepIdx;
              const isCancelled = order.status.toLowerCase() === "cancelled";
              return (
                <div
                  key={step.key}
                  className={`od-timeline__step ${isPast || isActive ? "is-done" : ""} ${isActive ? "is-active" : ""} ${isCancelled ? "is-cancelled" : ""}`}
                >
                  <div className="od-timeline__dot" />
                  <span className="od-timeline__label">{step.label}</span>
                </div>
              );
            })}
          </div>

          <div className="od-status-row">
            <span className={`od-status-badge ${statusInfo.cls}`}>{statusInfo.label}</span>
            <span className={`od-status-badge ${paymentInfo.cls}`}>{paymentInfo.label}</span>
          </div>

          <button 
            type="button" 
            className="btn-secondary" 
            style={{ width: "100%", marginTop: "15px", background: "#fdf2f8", borderColor: "#f472b6", color: "#be185d", fontWeight: "bold" }}
            onClick={() => setShowInvoice(true)}
          >
            📄 Xem hóa đơn bán hàng
          </button>


          {canCancel && (
            <>
              <form action={cancelAction}>
                <input type="hidden" name="orderId" value={order.id.toString()} />
                <button
                  type="submit"
                  className="btn-danger od-cancel-btn"
                  disabled={isCancelling}
                  onClick={(e) => {
                    if (!window.confirm("Bạn có chắc muốn hủy đơn hàng này không?")) {
                      e.preventDefault();
                    }
                  }}
                >
                  {isCancelling ? "Đang hủy…" : "Hủy đơn hàng"}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="od-summary-card">
          <h2 className="od-summary-card__title">Tổng kết đơn hàng</h2>
          <div className="od-totals">
            <div className="od-totals__line">
              <span>Tạm tính</span>
              <span>{formatCurrency(order.subTotal)}</span>
            </div>
            {order.discountTotal > 0n && (
              <div className="od-totals__line od-totals__line--disc">
                <span>Giảm {order.couponCode ? `(${order.couponCode})` : ""}</span>
                <span>−{formatCurrency(order.discountTotal)}</span>
              </div>
            )}
            {order.shippingTotal > 0n && (
              <div className="od-totals__line">
                <span>Vận chuyển</span>
                <span>{formatCurrency(order.shippingTotal)}</span>
              </div>
            )}
            {order.taxTotal > 0n && (
              <div className="od-totals__line">
                <span>Thuế</span>
                <span>{formatCurrency(order.taxTotal)}</span>
              </div>
            )}
            <div className="od-totals__line od-totals__line--total">
              <strong>Tổng cộng</strong>
              <strong>{formatCurrency(order.grandTotal)}</strong>
            </div>
          </div>

          {order.paymentMethodLabel && (
            <div className="od-payment-info">
              <CreditCard size={14} aria-hidden />
              <span>{order.paymentMethodLabel}</span>
            </div>
          )}

          {order.shippingMethodLabel && (
            <div className="od-payment-info">
              <Truck size={14} aria-hidden />
              <span>{order.shippingMethodLabel}</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
