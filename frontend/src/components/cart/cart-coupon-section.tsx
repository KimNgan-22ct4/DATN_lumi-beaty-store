"use client";

import { useActionState } from "react";
import { removeCouponAction, applyCouponAction, type CommerceActionResult } from "@/app/actions/commerce";

export function CartCouponSection({
  appliedCode,
}: {
  appliedCode: string | null;
}) {
  const [removeState, removeAction, removePending] = useActionState(
    (_s: CommerceActionResult | null) => removeCouponAction(),
    null,
  );

  const [applyState, applyAction, applyPending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) => applyCouponAction(formData),
    null,
  );

  // Logout from coupon removal — show inline feedback
  void removeState;
  void applyState;

  if (appliedCode) {
    return (
      <div className="cart-coupon-applied">
        <span className="cart-coupon-applied__code">
          Mã: <strong>{appliedCode}</strong>
        </span>
        <button
          type="submit"
          form="remove-coupon-form"
          className="cart-coupon-applied__remove"
          disabled={removePending}
        >
          ×
        </button>
        <form id="remove-coupon-form" action={removeAction} hidden />
      </div>
    );
  }

  return (
    <>
      {applyState && !applyState.ok ? (
        <div className="cart-page__alert cart-page__alert--err" role="alert">
          {applyState.message}
        </div>
      ) : null}
      {applyState?.ok && applyState.message ? (
        <div className="cart-page__alert cart-page__alert--ok" role="status">
          {applyState.message}
        </div>
      ) : null}
      <form action={applyAction} className="cart-coupon-form">
        <input
          type="text"
          name="couponCode"
          placeholder="Nhập mã giảm giá"
          className="cart-coupon-form__input"
          autoComplete="off"
        />
        <button type="submit" className="cart-coupon-form__btn" disabled={applyPending}>
          {applyPending ? "…" : "Áp dụng"}
        </button>
      </form>
    </>
  );
}
