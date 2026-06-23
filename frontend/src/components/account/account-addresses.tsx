"use client";

import { useActionState, useState } from "react";
import { Trash2, Star, Plus } from "lucide-react";
import {
  addAddressAction,
  deleteAddressAction,
  setDefaultAddressAction,
  type AccountActionResult,
} from "@/app/actions/account";

type Address = {
  id: bigint;
  firstName: string;
  lastName: string | null;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  isDefault: boolean;
};

function AddressForm({
  onCancel,
}: {
  onCancel: () => void;
}) {
  const [state, action, isPending] = useActionState(
    (_s: { ok: boolean; message: string } | null, formData: FormData) => addAddressAction(formData),
    null,
  );

  return (
    <form action={action} className="addr-form">
      {state && !state.ok ? (
        <div className="error-box" role="alert">{state.message}</div>
      ) : null}
      {state?.ok ? (
        <div className="addr-form__success" role="status">{state.message}</div>
      ) : null}

      <div className="addr-form__row">
        <div className="form-field">
          <label htmlFor="addr-label">Nhãn</label>
          <input type="text" id="addr-label" name="label" className="form-input" placeholder="Nhà riêng, Văn phòng…" />
        </div>
        <div className="form-field">
          <label htmlFor="addr-phone">Số điện thoại</label>
          <input type="tel" id="addr-phone" name="phone" className="form-input" placeholder="0901 234 567" />
        </div>
      </div>

      <div className="addr-form__row">
        <div className="form-field">
          <label htmlFor="addr-fn">Họ *</label>
          <input type="text" id="addr-fn" name="firstName" className="form-input" placeholder="Nguyễn" required />
        </div>
        <div className="form-field">
          <label htmlFor="addr-ln">Tên</label>
          <input type="text" id="addr-ln" name="lastName" className="form-input" placeholder="Văn A" />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="addr-line1">Địa chỉ *</label>
        <input type="text" id="addr-line1" name="addressLine1" className="form-input" placeholder="Số nhà, tên đường…" required />
      </div>

      <div className="form-field">
        <label htmlFor="addr-line2">Địa chỉ bổ sung</label>
        <input type="text" id="addr-line2" name="addressLine2" className="form-input" placeholder="Tầng, tòa, căn hộ…" />
      </div>

      <div className="addr-form__row">
        <div className="form-field">
          <label htmlFor="addr-city">Tỉnh / Thành phố *</label>
          <input type="text" id="addr-city" name="city" className="form-input" placeholder="TP. Hồ Chí Minh" required />
        </div>
        <div className="form-field">
          <label htmlFor="addr-state">Quận / Huyện</label>
          <input type="text" id="addr-state" name="state" className="form-input" placeholder="Quận 1" />
        </div>
      </div>

      <div className="addr-form__actions">
        <button type="submit" className="btn-primary" disabled={isPending}>
          {isPending ? "Đang lưu…" : "Lưu địa chỉ"}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Hủy
        </button>
      </div>
    </form>
  );
}

/** Inline action button for delete — handles state with useActionState */
function DeleteAddressButton({ addressId }: { addressId: bigint }) {
  const [state, action, isPending] = useActionState(
    (_s: AccountActionResult | null) => deleteAddressAction(addressId),
    null,
  );

  return (
    <form action={action}>
      {state && !state.ok ? (
        <span className="text-xs text-red-500">{state.message}</span>
      ) : null}
      <button
        type="submit"
        className="addr-card__action addr-card__action--del"
        title="Xóa"
        disabled={isPending}
      >
        <Trash2 size={14} aria-label="Xóa địa chỉ" />
      </button>
    </form>
  );
}

/** Inline action button for set-default */
function SetDefaultAddressButton({ addressId }: { addressId: bigint }) {
  const [state, action, isPending] = useActionState(
    (_s: AccountActionResult | null) => setDefaultAddressAction(addressId),
    null,
  );

  return (
    <form action={action}>
      {state && !state.ok ? (
        <span className="text-xs text-red-500">{state.message}</span>
      ) : null}
      <button
        type="submit"
        className="addr-card__action"
        title="Đặt làm mặc định"
        disabled={isPending}
      >
        <Star size={14} aria-label="Đặt làm mặc định" />
      </button>
    </form>
  );
}

export function AccountAddresses({ addresses }: { addresses: Address[] }) {
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <div className="account-address-form">
        <h2 className="account-section-title">Thêm địa chỉ mới</h2>
        <AddressForm onCancel={() => setShowForm(false)} />
      </div>
    );
  }

  return (
    <div className="account-addresses">
      <div className="account-addresses__head">
        <div className="account-section-title">
          Địa chỉ giao hàng ({addresses.length})
        </div>
        <button
          className="btn-primary btn-primary--sm"
          onClick={() => setShowForm(true)}
        >
          <Plus size={14} aria-hidden /> Thêm địa chỉ
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="account-empty">
          <div className="account-empty__icon" aria-hidden>📍</div>
          <h2 className="account-empty__title">Chưa có địa chỉ nào</h2>
          <p className="account-empty__sub">Lưu địa chỉ giao hàng để đặt hàng nhanh hơn.</p>
          <button className="btn-primary" onClick={() => setShowForm(true)}>
            Thêm địa chỉ
          </button>
        </div>
      ) : (
        <div className="addr-list">
          {addresses.map((addr) => (
            <div key={addr.id.toString()} className="addr-card">
              <div className="addr-card__header">
                <div className="addr-card__label">
                  {addr.label || "Địa chỉ"}
                  {addr.isDefault ? (
                    <span className="addr-card__default">Mặc định</span>
                  ) : null}
                </div>
                <div className="addr-card__actions">
                  {!addr.isDefault ? (
                    <SetDefaultAddressButton addressId={addr.id} />
                  ) : null}
                  <DeleteAddressButton addressId={addr.id} />
                </div>
              </div>
              <p className="addr-card__name">{addr.firstName} {addr.lastName}</p>
              <p className="addr-card__line">{addr.addressLine1}{addr.addressLine2 ? `, ${addr.addressLine2}` : ""}</p>
              <p className="addr-card__line">{addr.city ?? ""}{addr.state ? `, ${addr.state}` : ""}</p>
              {addr.phone ? <p className="addr-card__phone">{addr.phone}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
