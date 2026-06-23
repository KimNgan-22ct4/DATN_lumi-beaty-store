"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AdminError]", error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, color: "var(--ink)" }}>
        Lỗi hệ thống Admin
      </h2>
      <p style={{ color: "var(--ink-soft)", marginBottom: 24, maxWidth: 400 }}>
        {error.message || "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại."}
      </p>
      {error.digest && (
        <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 24 }}>
          Mã lỗi: <code>{error.digest}</code>
        </p>
      )}
      <button
        onClick={reset}
        style={{
          padding: "10px 24px",
          background: "var(--brand)",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Thử lại
      </button>
    </div>
  );
}
