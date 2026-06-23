export default function ShopLoading() {
  return (
    <div className="shop-layout">
      {/* Sidebar skeleton */}
      <aside className="shop-sidebar">
        <div className="skeleton" style={{ height: 24, width: "60%", marginBottom: 20 }} />
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="skeleton" style={{ height: 18, width: "80%", marginBottom: 12 }} />
        ))}
        <div className="skeleton" style={{ height: 1, margin: "24px 0" }} />
        <div className="skeleton" style={{ height: 24, width: "50%", marginBottom: 16 }} />
        {[1, 2].map((i) => (
          <div key={i} className="skeleton" style={{ height: 40, borderRadius: 8, marginBottom: 10 }} />
        ))}
      </aside>

      {/* Product grid skeleton */}
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 24 }}>
          <div className="skeleton" style={{ height: 20, width: 120 }} />
          <div className="skeleton" style={{ height: 36, width: 160, borderRadius: 8 }} />
        </div>
        <div className="product-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="product-card-skeleton">
              <div className="skeleton" style={{ aspectRatio: "3/4", borderRadius: 12, marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 14, width: "70%", marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 18, width: "40%" }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
