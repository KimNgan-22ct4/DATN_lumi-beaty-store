export default function ProductLoading() {
  return (
    <div className="product-detail-layout" style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48 }}>
        {/* Gallery skeleton */}
        <div>
          <div className="skeleton" style={{ aspectRatio: "1/1", borderRadius: 16, marginBottom: 12 }} />
          <div style={{ display: "flex", gap: 8 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" style={{ width: 72, height: 72, borderRadius: 8 }} />
            ))}
          </div>
        </div>

        {/* Info skeleton */}
        <div>
          <div className="skeleton" style={{ height: 14, width: 100, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 32, width: "80%", marginBottom: 8 }} />
          <div className="skeleton" style={{ height: 32, width: "60%", marginBottom: 20 }} />
          <div className="skeleton" style={{ height: 28, width: 140, marginBottom: 24 }} />
          <div className="skeleton" style={{ height: 1, marginBottom: 24 }} />
          <div className="skeleton" style={{ height: 20, width: 80, marginBottom: 12 }} />
          <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ width: 56, height: 56, borderRadius: 8 }} />
            ))}
          </div>
          <div className="skeleton" style={{ height: 52, borderRadius: 10, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 52, borderRadius: 10 }} />
        </div>
      </div>
    </div>
  );
}
