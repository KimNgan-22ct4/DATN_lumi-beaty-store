"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { formatCompactDate, formatCurrency } from "@/lib/utils";
import { updateOrderStatusAction, type AdminActionResult } from "@/app/actions/admin";
import { useToast } from "@/components/ui/toast-provider";

type OrderRow = {
  id: bigint;
  orderNumber: string;
  customerEmail: string | null;
  customerPhone: string | null;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  grandTotal: bigint;
  placedAt: Date | null;
  createdAt?: Date | null;
};

const STATUS_OPTIONS = [
  { value: "pending", label: "Chờ xử lý" },
  { value: "processing", label: "Đang xử lý" },
  { value: "shipped", label: "Đã giao" },
  { value: "delivered", label: "Đã nhận" },
  { value: "cancelled", label: "Đã hủy" },
];

const PAYMENT_OPTIONS = [
  { value: "pending", label: "Chưa thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "failed", label: "Thất bại" },
  { value: "refunded", label: "Hoàn tiền" },
];

const FULFILLMENT_OPTIONS = [
  { value: "unfulfilled", label: "Chưa giao" },
  { value: "partially_shipped", label: "Giao một phần" },
  { value: "shipped", label: "Đang giao" },
  { value: "delivered", label: "Đã giao" },
  { value: "cancelled", label: "Đã hủy" },
];

function OrderRowForm({ order }: { order: OrderRow }) {
  const { success: toastSuccess, error: toastError } = useToast();
  const prevState = useRef<AdminActionResult | null>(null);

  const [state, formAction, isPending] = useActionState<
    AdminActionResult,
    FormData
  >(updateOrderStatusAction, null as unknown as AdminActionResult);

  // Show feedback once per state change
  useEffect(() => {
    if (state && state !== prevState.current) {
      prevState.current = state;
      if (state.ok) {
        toastSuccess(state.message ?? "Đã cập nhật.");
      } else {
        toastError(state.message);
      }
    }
  }, [state, toastSuccess, toastError]);

  return (
    <tr>
      <td>
        <div className="admin-order-number">{order.orderNumber}</div>
        {order.customerEmail && (
          <div className="admin-order-email">{order.customerEmail}</div>
        )}
        {order.customerPhone && (
          <div className="admin-order-phone">{order.customerPhone}</div>
        )}
      </td>
      <td className="admin-order-date">
        {formatCompactDate(order.placedAt ?? order.createdAt ?? null)}
      </td>
      <td>
        <select
          name="status"
          className="admin-select"
          defaultValue={order.status}
          form={`update-order-${order.id}`}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <select
          name="paymentStatus"
          className="admin-select"
          defaultValue={order.paymentStatus}
          form={`update-order-${order.id}`}
        >
          {PAYMENT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </td>
      <td>
        <select
          name="fulfillmentStatus"
          className="admin-select"
          defaultValue={order.fulfillmentStatus}
          form={`update-order-${order.id}`}
        >
          {FULFILLMENT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </td>
      <td className="admin-order-total">
        {formatCurrency(order.grandTotal)}
      </td>
      <td className="admin-order-action">
        <form
          id={`update-order-${order.id}`}
          action={formAction}
        >
          <input type="hidden" name="orderId" value={order.id.toString()} />
        </form>
        <button
          type="submit"
          form={`update-order-${order.id}`}
          className="btn-admin-update"
          disabled={isPending}
        >
          {isPending ? "…" : "Cập nhật"}
        </button>
        <Link href={`/admin/orders/${order.id}`} className="btn-secondary btn-secondary--sm">
          Chi tiết
        </Link>
      </td>
    </tr>
  );
}

export function AdminOrderTable({ orders }: { orders: OrderRow[] }) {
  if (!orders.length) {
    return (
      <div className="panel" style={{ padding: "3rem", textAlign: "center", color: "var(--muted, #888)" }}>
        Chưa có đơn hàng nào.
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <table className="admin-table admin-orders-table">
        <thead>
          <tr>
            <th>Đơn hàng</th>
            <th>Ngày</th>
            <th>Trạng thái</th>
            <th>Thanh toán</th>
            <th>Giao hàng</th>
            <th>Tổng</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <OrderRowForm key={order.id.toString()} order={order} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
