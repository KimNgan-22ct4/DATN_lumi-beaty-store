"use client";

import { useActionState } from "react";
import { updateProfileAction, updatePasswordAction } from "@/app/actions/account";
import { logoutAction } from "@/app/actions/auth";

type User = {
  id: bigint;
  name: string;
  email: string;
  phone: string | null;
  role: string;
};

export function AccountProfile({ user }: { user: User }) {
  const [state, action, isPending] = useActionState(
    (_s: { ok: boolean; message: string } | null, formData: FormData) => updateProfileAction(formData),
    null,
  );

  const [pwState, pwAction, isPwPending] = useActionState(
    (_s: { ok: boolean; message: string } | null, formData: FormData) => updatePasswordAction(formData),
    null,
  );

  return (
    <div className="account-profile">
      <h2 className="account-section-title">Quản lý tài khoản</h2>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "2rem", marginTop: "1.5rem" }}>
        {/* Form thông tin cá nhân */}
        <div style={{ padding: "1.75rem", borderRadius: "16px", border: "1px solid rgba(176, 48, 112, 0.08)", background: "#fff", boxShadow: "0 4px 20px rgba(176, 48, 112, 0.02)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#1a0a12", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "8px" }}>
            👤 Thông tin cá nhân
          </h3>

          {state?.ok ? (
            <div className="success-box" role="status" style={{ marginBottom: "1rem" }}>{state.message}</div>
          ) : null}
          {state && !state.ok ? (
            <div className="error-box" role="alert" style={{ marginBottom: "1rem" }}>{state.message}</div>
          ) : null}

          <form action={action} className="profile-form">
            <div className="form-field">
              <label htmlFor="prof-name">Họ và tên *</label>
              <input
                type="text"
                id="prof-name"
                name="name"
                className="form-input"
                defaultValue={user.name}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-phone">Số điện thoại</label>
              <input
                type="tel"
                id="prof-phone"
                name="phone"
                className="form-input"
                defaultValue={user.phone ?? ""}
                placeholder="0901 234 567"
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-email">Email</label>
              <input
                type="email"
                id="prof-email"
                className="form-input"
                value={user.email}
                disabled
                aria-disabled
              />
              <p className="form-hint">Email không thể thay đổi.</p>
            </div>

            <button type="submit" className="btn-primary btn-primary--full" disabled={isPending}>
              {isPending ? "Đang cập nhật…" : "Lưu thay đổi"}
            </button>
          </form>
        </div>

        {/* Form đổi mật khẩu */}
        <div style={{ padding: "1.75rem", borderRadius: "16px", border: "1px solid rgba(176, 48, 112, 0.08)", background: "#fff", boxShadow: "0 4px 20px rgba(176, 48, 112, 0.02)" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#1a0a12", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "8px" }}>
            🔑 Đổi mật khẩu
          </h3>

          {pwState?.ok ? (
            <div className="success-box" role="status" style={{ marginBottom: "1rem" }}>{pwState.message}</div>
          ) : null}
          {pwState && !pwState.ok ? (
            <div className="error-box" role="alert" style={{ marginBottom: "1rem" }}>{pwState.message}</div>
          ) : null}

          <form action={pwAction} className="profile-form">
            <div className="form-field">
              <label htmlFor="pw-current">Mật khẩu hiện tại *</label>
              <input
                type="password"
                id="pw-current"
                name="currentPassword"
                className="form-input"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="pw-new">Mật khẩu mới *</label>
              <input
                type="password"
                id="pw-new"
                name="newPassword"
                className="form-input"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="pw-confirm">Xác nhận mật khẩu mới *</label>
              <input
                type="password"
                id="pw-confirm"
                name="confirmPassword"
                className="form-input"
                required
              />
            </div>

            <button type="submit" className="btn-primary btn-primary--full" disabled={isPwPending}>
              {isPwPending ? "Đang đổi mật khẩu…" : "Đổi mật khẩu"}
            </button>
          </form>
        </div>
      </div>

      <div className="profile-logout" style={{ marginTop: "2.5rem", borderTop: "1px solid rgba(176, 48, 112, 0.08)", paddingTop: "1.5rem" }}>
        <h3 className="account-section-title">Đăng xuất</h3>
        <form action={logoutAction}>
          <button type="submit" className="btn-ghost">
            Đăng xuất khỏi tài khoản
          </button>
        </form>
      </div>
    </div>
  );
}
