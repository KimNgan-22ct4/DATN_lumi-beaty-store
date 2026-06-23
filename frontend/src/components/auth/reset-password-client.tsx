"use client";

import Link from "next/link";
import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { resetPasswordAction, type ResetPasswordResult } from "@/app/actions/auth";

function ResetForm({ token }: { token: string }) {
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [state, formAction, isPending] = useActionState(
    (prev: ResetPasswordResult | null, formData: FormData) =>
      resetPasswordAction(prev, formData),
    null,
  );

  // Read token from URL on mount (client-side only)
  const [urlToken, _setUrlToken] = useState(token);

  useEffect(() => {
    if (state?.ok && state.redirectTo) {
      window.location.href = state.redirectTo;
    }
  }, [state]);

  if (state?.ok && state.redirectTo) {
    return (
      <div className="login-page">
        <div className="login-inner">
          <div className="login-form-area">
            <div className="login-form-box">
              <div className="success-box" role="alert">
                <p>Mật khẩu đã được đặt lại thành công!</p>
                <p>
                  <Link href="/login" className="link-back">
                    ← Đăng nhập ngay
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayToken = urlToken || token;

  if (!displayToken) {
    return (
      <div className="login-page">
        <div className="login-inner">
          <div className="login-form-area">
            <div className="login-form-box">
              <div className="error-box" role="alert">
                Liên kết đặt lại mật khẩu không hợp lệ.{" "}
                <Link href="/forgot-password" className="underline">
                  Yêu cầu liên kết mới
                </Link>
                .
              </div>
              <div className="login-links">
                <Link href="/login" className="link-back">
                  ← Quay lại đăng nhập
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="login-page">
      <div className="login-inner">
        <div
          className="login-bg"
          style={{
            backgroundImage:
              "url('https://trend-luxe.monamedia.net/wp-content/uploads/2024/11/11342.jpg')",
          }}
        >
          <div className="login-bg-overlay">
            <div className="login-logo-area">
              <Link href="/" className="store-logo-link">
                <Image src="/lumi-beauty-logo.svg" width={160} height={40} alt="Lumi Beauty" style={{ height: "40px", width: "auto", filter: "brightness(0) invert(1)" }} />
              </Link>
            </div>
            <div className="login-title-area">
              <h1 className="login-hero-title">Tạo mật<br />khẩu mới</h1>
              <p className="login-hero-sub">
                Nhập mật khẩu mới cho tài khoản<br />Lumi Beauty của bạn.
              </p>
            </div>
          </div>
        </div>

        <div className="login-form-area">
          <div className="login-form-box">
            <div className="login-form-header">
              <span className="login-kicker">Bảo mật</span>
              <h2 className="login-heading">Đặt mật khẩu mới</h2>
            </div>

            {state && !state.ok ? (
              <div className="error-box" role="alert">
                {state.message}
              </div>
            ) : null}

            <form action={formAction} className="form-stack">
              <input type="hidden" name="token" value={displayToken} />

              <div className="form-field">
                <label htmlFor="rp-password">Mật khẩu mới</label>
                <div className="input-icon-wrap">
                  <input
                    type={showPw ? "text" : "password"}
                    id="rp-password"
                    name="password"
                    className="form-input"
                    placeholder="Ít nhất 8 ký tự"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="input-icon-btn"
                    aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    onClick={() => setShowPw((v) => !v)}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="rp-confirm">Xác nhận mật khẩu mới</label>
                <div className="input-icon-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    id="rp-confirm"
                    name="confirmPassword"
                    className="form-input"
                    placeholder="Nhập lại mật khẩu mới"
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="input-icon-btn"
                    aria-label={showConfirm ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    onClick={() => setShowConfirm((v) => !v)}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-submit" disabled={isPending}>
                {isPending ? "Đang xử lý…" : "Đặt lại mật khẩu"}
              </button>
            </form>

            <div className="login-links">
              <Link href="/login" className="link-back">
                ← Quay lại đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ResetPasswordClientProps {
  token: string;
}

export function ResetPasswordClient({ token }: ResetPasswordClientProps) {
  return <ResetForm token={token} />;
}
