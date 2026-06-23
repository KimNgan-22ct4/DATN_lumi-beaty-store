import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { resendVerificationEmailAction } from "@/app/actions/auth";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";

export const metadata = {
  title: "Gửi lại email xác minh — Lumi Beauty",
  robots: "noindex, nofollow",
};

export default async function ResendVerificationPage() {
  const user = await requireUser().catch(() => null);

  if (!user) redirect("/login");

  let status: "already" | "sent" | "error" = "sent";
  let message = "";

  if (user.emailVerifiedAt) {
    status = "already";
    message = "Email của bạn đã được xác minh.";
  } else {
    const result = await resendVerificationEmailAction();
    if (result.ok) {
      status = "sent";
      message = result.message;
    } else {
      status = "error";
      message = result.message;
    }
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
                {status === "already" ? "Đã xác minh" : status === "sent" ? "Đã gửi!" : "Lỗi"}
              </h2>
            </div>

            {status === "already" ? (
              <div className="success-box" role="status">
                <p>{message}</p>
              </div>
            ) : status === "sent" ? (
              <div className="success-box" role="status">
                <p>{message}</p>
                <p className="form-hint">
                  Không nhận được? Kiểm tra thư mục spam.
                </p>
              </div>
            ) : (
              <div className="error-box" role="alert">
                <p>{message}</p>
              </div>
            )}

            <div className="login-links">
              <Link href="/account" className="link-back">
                ← Quay lại tài khoản
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
