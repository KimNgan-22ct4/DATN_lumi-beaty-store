export default function CheckoutLoading() {
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px" }}>
      <div className="skeleton" style={{ height: 32, width: 200, marginBottom: 32 }} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: 40 }}>
        {/* Form skeleton */}
        <div>
          <div className="skeleton" style={{ height: 20, width: 150, marginBottom: 20 }} />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ marginBottom: 16 }}>
              <div className="skeleton" style={{ height: 14, width: 100, marginBottom: 6 }} />
              <div className="skeleton" style={{ height: 44, borderRadius: 8 }} />
            </div>
          ))}
          <div className="skeleton" style={{ height: 20, width: 150, marginBottom: 20, marginTop: 32 }} />
          {[1, 2].map((i) => (
            <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 14, padding: 16, borderRadius: 10, border: "1px solid var(--line)" }}>
              <div className="skeleton" style={{ width: 20, height: 20, borderRadius: "50%" }} />
              <div>
                <div className="skeleton" style={{ height: 16, width: 120, marginBottom: 4 }} />
                <div className="skeleton" style={{ height: 14, width: 80 }} />
              </div>
            </div>
          ))}
        </div>

        {/* Order summary skeleton */}
        <div>
          <div className="skeleton" style={{ height: 20, width: 150, marginBottom: 20 }} />
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: "flex", gap: 12, marginBottom: 16 }}>
              <div className="skeleton" style={{ width: 64, height: 64, borderRadius: 8 }} />
              <div style={{ flex: 1 }}>
                <div className="skeleton" style={{ height: 14, width: "70%", marginBottom: 6 }} />
                <div className="skeleton" style={{ height: 14, width: "40%" }} />
              </div>
            </div>
          ))}
          <div className="skeleton" style={{ height: 1, margin: "16px 0" }} />
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <div className="skeleton" style={{ height: 14, width: 100 }} />
              <div className="skeleton" style={{ height: 14, width: 80 }} />
            </div>
          ))}
          <div className="skeleton" style={{ height: 52, borderRadius: 10, marginTop: 24 }} />
        </div>
      </div>
    </div>
  );
}
