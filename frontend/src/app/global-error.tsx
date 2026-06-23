"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html lang="vi">
      <body>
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
          <p
            style={{
              fontSize: "5rem",
              fontWeight: 900,
              color: "#fecaca",
              lineHeight: 1,
              margin: "0 0 1rem",
              fontFamily: "Georgia, serif",
            }}
          >
            !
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
            Đã xảy ra lỗi
          </h1>

          <p
            style={{
              color: "#666",
              fontSize: "0.92rem",
              lineHeight: 1.7,
              maxWidth: "360px",
              margin: "0 0 0.75rem",
            }}
          >
            {error.message || "Một lỗi không mong muốn đã xảy ra. Vui lòng thử lại."}
          </p>

          {error.digest && (
            <p
              style={{
                fontSize: "0.72rem",
                color: "#aaa",
                margin: "0 0 2rem",
                fontFamily: "monospace",
              }}
            >
              Mã lỗi: {error.digest}
            </p>
          )}

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
            <button
              onClick={reset}
              style={{
                padding: "0.8rem 1.75rem",
                borderRadius: "4px",
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                textDecoration: "none",
                background: "#111",
                color: "#fff",
                border: "1px solid #111",
                cursor: "pointer",
              }}
            >
              Thử lại
            </button>
            <Link
              href="/"
              style={{
                padding: "0.8rem 1.75rem",
                borderRadius: "4px",
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                textDecoration: "none",
                background: "transparent",
                color: "#111",
                border: "1px solid #111",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
