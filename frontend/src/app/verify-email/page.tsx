import Link from "next/link";
import { verifyEmailAction } from "@/app/actions/auth";
import { Logo } from "@/components/layout/logo";

export const metadata = {
  title: "Xác minh email — Lumi Beauty",
  robots: "noindex, nofollow",
};

interface VerifyEmailPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const params = await searchParams;
  const rawToken = params.token;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken ?? "";

  let status: "loading" | "success" | "error" = "loading";
  let message = "";

  if (token) {
    const result = await verifyEmailAction(token);
    if (result.ok) {
      status = "success";
      message = "Xác minh email thành công! Tài khoản của bạn đã được kích hoạt.";
    } else {
      status = "error";
      message = result.message;
    }
  } else {
    status = "error";
    message = "Liên kết xác minh không hợp lệ.";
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
              <Logo />
            </div>
          </div>
        </div>

        <div className="login-form-area">
          <div className="login-form-box">
            <div className="login-form-header">
              <span className="login-kicker">Xác minh email</span>
              <h2 className="login-heading">
                {status === "success" ? "Đã xác minh!" : "Có vấn đề"}
              </h2>
            </div>

            {status === "success" ? (
              <div className="success-box" role="alert">
                <p>{message}</p>
                <p>Bạn có thể đăng nhập và sử dụng đầy đủ tính năng của Lumi Beauty.</p>
                <Link href="/login" className="link-back" style={{ marginTop: "12px", display: "inline-block" }}>
                  ← Đăng nhập ngay
                </Link>
              </div>
            ) : (
              <div className="error-box" role="alert">
                <p>{message}</p>
                <p>
                  <Link href="/account" className="link-back">
                    Quay lại tài khoản để gửi lại email xác minh.
                  </Link>
                </p>
              </div>
            )}

            <div className="login-links" style={{ marginTop: "16px" }}>
              <Link href="/login" className="link-back">
                ← Đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
