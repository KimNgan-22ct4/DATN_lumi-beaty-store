export default function AdminLoading() {
  return (
    <div style={{ padding: 32 }}>
      {/* Page title */}
      <div className="skeleton" style={{ height: 28, width: 200, marginBottom: 24 }} />

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20, marginBottom: 32 }}>
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{ background: "var(--surface)", borderRadius: 12, padding: 20, border: "1px solid var(--line)" }}
          >
            <div className="skeleton" style={{ height: 14, width: 80, marginBottom: 12 }} />
            <div className="skeleton" style={{ height: 28, width: "60%" }} />
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div style={{ background: "var(--surface)", borderRadius: 12, border: "1px solid var(--line)", overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", display: "flex", gap: 12 }}>
          <div className="skeleton" style={{ height: 36, width: 200, borderRadius: 8 }} />
          <div className="skeleton" style={{ height: 36, width: 120, borderRadius: 8 }} />
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            style={{
              padding: "14px 20px",
              borderBottom: "1px solid var(--line)",
              display: "flex",
              gap: 16,
              alignItems: "center",
            }}
          >
            <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 8, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ height: 14, width: "40%", marginBottom: 6 }} />
              <div className="skeleton" style={{ height: 12, width: "25%" }} />
            </div>
            <div className="skeleton" style={{ height: 24, width: 80, borderRadius: 20 }} />
            <div className="skeleton" style={{ height: 14, width: 100 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
