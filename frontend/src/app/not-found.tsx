import Link from "next/link";
import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        textAlign: "center",
        background: "#fafafa",
      }}
    >
      <div style={{ marginBottom: "1.5rem" }}>
        <Logo />
      </div>

      <p
        style={{
          fontSize: "5rem",
          fontWeight: 900,
          color: "#e5e5e5",
          lineHeight: 1,
          margin: "0 0 1rem",
          fontFamily: "var(--font-playfair, Georgia, serif)",
        }}
      >
        404
      </p>

      <h1
        style={{
          fontSize: "clamp(1.25rem, 3vw, 1.75rem)",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          color: "#111",
          margin: "0 0 0.75rem",
        }}
      >
        Trang không tồn tại
      </h1>

      <p
        style={{
          color: "#666",
          fontSize: "0.92rem",
          lineHeight: 1.7,
          maxWidth: "360px",
          margin: "0 0 2rem",
        }}
      >
        Trang bạn đang tìm kiếm có thể đã bị gỡ, đổi đường dẫn, hoặc không tồn tại.
      </p>

      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
        <Link
          href="/"
          className="btn-primary"
          style={{ padding: "0.8rem 1.75rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", textDecoration: "none", background: "#111", color: "#fff", display: "inline-flex", alignItems: "center" }}
        >
          Về trang chủ
        </Link>
        <Link
          href="/shop"
          className="btn-secondary"
          style={{ padding: "0.8rem 1.75rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", textDecoration: "none", background: "transparent", color: "#111", border: "1px solid #111", display: "inline-flex", alignItems: "center" }}
        >
          Cửa hàng
        </Link>
      </div>
    </div>
  );
}
