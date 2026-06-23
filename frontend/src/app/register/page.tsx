import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata = {
  title: "Tạo tài khoản — Lumi Beauty",
};

export default async function RegisterPage() {
  return (
    <div className="login-page">
      <div className="login-inner">
        <div
          className="login-bg"
          style={{
            backgroundImage:
              "url('/images/login_register_new_bg.png')",
          }}
        >
          <div className="login-bg-overlay">
            <div className="login-logo-area">
              <Logo />
            </div>
            <div className="login-title-area">
              <h1 className="login-hero-title">
                Tham gia<br />Lumi Beauty
              </h1>
              <p className="login-hero-sub">
                Tạo tài khoản để nhận ưu đãi làm đẹp,<br />
                theo dõi đơn hàng và lưu wishlist riêng.
              </p>
            </div>
          </div>
        </div>

        <div className="login-form-area">
          <div className="login-form-box">
            <div className="login-form-header">
              <span className="login-kicker">Thành viên mới</span>
              <h2 className="login-heading">Tạo tài khoản</h2>
            </div>

            <RegisterForm />

            <div className="login-links">
              <Link href="/login" className="link-back">
                ← Đã có tài khoản? Đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
