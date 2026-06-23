"use client";

import { useActionState, useEffect, useRef } from "react";
import { updateCustomerAction, type AdminCustomerResult } from "@/app/actions/admin-customers";
import { useToast } from "@/components/ui/toast-provider";

type Customer = {
  id: bigint;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
};

export function AdminCustomerForm({ customer }: { customer: Customer }) {
  const { success, error } = useToast();
  const prevState = useRef<AdminCustomerResult | null>(null);
  const [state, formAction, pending] = useActionState<AdminCustomerResult, FormData>(
    updateCustomerAction,
    null as unknown as AdminCustomerResult,
  );

  useEffect(() => {
    if (!state || state === prevState.current) return;
    prevState.current = state;
    if (state.ok) success(state.message);
    else error(state.message);
  }, [state, success, error]);

  return (
    <form action={formAction} className="admin-form-card">
      <input type="hidden" name="customerId" value={customer.id.toString()} />
      <h2 className="admin-form-card__title">Thông tin khách hàng</h2>

      <div className="form-row form-row--2">
        <div className="form-field">
          <label htmlFor="name">Tên khách hàng</label>
          <input id="name" name="name" className="form-input" defaultValue={customer.name} required />
        </div>
        <div className="form-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="form-input" defaultValue={customer.email} required />
        </div>
      </div>

      <div className="form-row form-row--2">
        <div className="form-field">
          <label htmlFor="phone">Điện thoại</label>
          <input id="phone" name="phone" className="form-input" defaultValue={customer.phone ?? ""} />
        </div>
        <div className="form-field">
          <label htmlFor="role">Phân quyền</label>
          <select id="role" name="role" className="form-input" defaultValue={customer.role}>
            <option value="customer">Khách hàng</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      <label className="admin-inline-check">
        <input type="checkbox" name="isActive" value="1" defaultChecked={customer.isActive} />
        <span>Tài khoản đang hoạt động</span>
      </label>

      <div className="admin-form-actions">
        <button className="btn-primary" type="submit" disabled={pending}>
          {pending ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}
