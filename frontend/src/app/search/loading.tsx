export default function SearchLoading() {
  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
      <div className="skeleton" style={{ height: 48, borderRadius: 12, marginBottom: 32 }} />
      <div className="skeleton" style={{ height: 16, width: 180, marginBottom: 24 }} />
      <div className="product-grid">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton" style={{ aspectRatio: "3/4", borderRadius: 12, marginBottom: 12 }} />
            <div className="skeleton" style={{ height: 14, width: "70%", marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 18, width: "40%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
