import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { Logo } from "@/components/layout/logo";

export const metadata = {
  title: "Đăng nhập — Lumi Beauty",
  robots: "noindex, nofollow",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : "";
  const registered = typeof params.registered === "string";
  const redirectTo = typeof params.redirect === "string"
    ? params.redirect
    : typeof params.next === "string"
      ? params.next
      : "";

  return (
    <div className="login-page">
      <div className="login-inner">
        <div className="login-bg" style={{
          backgroundImage: "url('/images/login_register_new_bg.png')"
        }}>
          <div className="login-bg-overlay">
            <div className="login-logo-area">
              <Logo />
            </div>
            <div className="login-title-area">
              <h1 className="login-hero-title">Chào mừng<br />đến Lumi Beauty</h1>
              <p className="login-hero-sub">
                Đăng nhập để quản lý đơn hàng, wishlist và<br />ưu đãi làm đẹp dành cho thành viên.
              </p>
            </div>
          </div>
        </div>

        <div className="login-form-area">
          <div className="login-form-box">
            <Link href="/" className="login-back-link" aria-label="Về trang chủ">
              <ArrowLeft size={18} />
            </Link>

            <div className="login-form-header">
              <span className="login-kicker">Tài khoản</span>
              <h2 className="login-heading">Đăng nhập</h2>
            </div>

            {error ? (
              <div className="error-box">
                {error}
              </div>
            ) : null}

            {typeof params.reset === "string" ? (
              <div className="success-box" role="alert">
                Mật khẩu đã được đặt lại thành công. Hãy đăng nhập.
              </div>
            ) : null}

            {registered ? (
              <div className="success-box" role="alert">
                Đăng ký thành công. Vui lòng đăng nhập để tiếp tục mua sắm.
              </div>
            ) : null}

            <form action={loginAction} className="form-stack">
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <div className="form-field">
                <label htmlFor="email">Email</label>
                <input type="email" id="email" name="email" className="form-input" placeholder="Nhập email của bạn" required />
              </div>
              <div className="form-field">
                <label htmlFor="password">Mật khẩu</label>
                <input type="password" id="password" name="password" className="form-input" placeholder="Nhập mật khẩu" required />
              </div>
              <button type="submit" className="btn-submit">
                Đăng nhập
              </button>
            </form>

            <div className="login-links">
              <Link href="/forgot-password" className="link-back">
                Quên mật khẩu?
              </Link>
              <Link href="/register" className="link-back">
                Chưa có tài khoản? <strong>Đăng ký</strong>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
