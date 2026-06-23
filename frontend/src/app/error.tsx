"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function StoreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[StoreError]", error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 24px",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 48, marginBottom: 16 }}>🌸</div>
      <h2
        style={{
          fontFamily: "var(--font-playfair)",
          fontSize: 24,
          fontWeight: 700,
          color: "var(--ink)",
          marginBottom: 8,
        }}
      >
        Đã có lỗi xảy ra
      </h2>
      <p style={{ color: "var(--ink-soft)", marginBottom: 28, maxWidth: 400 }}>
        Rất tiếc, đã xảy ra lỗi không mong muốn. Vui lòng thử lại hoặc quay về trang chủ.
      </p>
      <div style={{ display: "flex", gap: 12 }}>
        <button
          onClick={reset}
          style={{
            padding: "12px 24px",
            background: "var(--brand)",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            fontWeight: 600,
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          Thử lại
        </button>
        <Link
          href="/"
          style={{
            padding: "12px 24px",
            border: "1px solid var(--line)",
            borderRadius: 8,
            fontWeight: 600,
            fontSize: 14,
            color: "var(--ink)",
            textDecoration: "none",
          }}
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
