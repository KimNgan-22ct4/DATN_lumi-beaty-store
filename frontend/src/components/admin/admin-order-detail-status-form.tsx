"use client";

import { useActionState, useEffect, useRef } from "react";
import { updateOrderStatusAction, type AdminActionResult } from "@/app/actions/admin";
import { useToast } from "@/components/ui/toast-provider";

type OrderStatus = {
  id: bigint;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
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

export function AdminOrderDetailStatusForm({ order }: { order: OrderStatus }) {
  const { success, error } = useToast();
  const prevState = useRef<AdminActionResult | null>(null);
  const [state, formAction, pending] = useActionState<AdminActionResult, FormData>(
    updateOrderStatusAction,
    null as unknown as AdminActionResult,
  );

  useEffect(() => {
    if (!state || state === prevState.current) return;
    prevState.current = state;
    if (state.ok) success(state.message ?? "Đã cập nhật đơn hàng.");
    else error(state.message);
  }, [state, success, error]);

  return (
    <form action={formAction} className="panel p-6 admin-detail-panel">
      <input type="hidden" name="orderId" value={order.id.toString()} />
      <h2>Cập nhật trạng thái</h2>
      <div className="form-row form-row--3">
        <div className="form-field">
          <label>Trạng thái đơn hàng</label>
          <select name="status" className="form-input" defaultValue={order.status}>
            {STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label>Thanh toán</label>
          <select name="paymentStatus" className="form-input" defaultValue={order.paymentStatus}>
            {PAYMENT_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label>Giao hàng</label>
          <select name="fulfillmentStatus" className="form-input" defaultValue={order.fulfillmentStatus}>
            {FULFILLMENT_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
      </div>
      <div className="admin-form-actions">
        <button className="btn-primary" disabled={pending} type="submit">
          {pending ? "Đang cập nhật..." : "Cập nhật đơn hàng"}
        </button>
      </div>
    </form>
  );
}
