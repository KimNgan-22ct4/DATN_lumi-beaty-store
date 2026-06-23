export default function StoriesLoading() {
  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
      <div className="skeleton" style={{ height: 36, width: 200, marginBottom: 8 }} />
      <div className="skeleton" style={{ height: 16, width: 320, marginBottom: 40 }} />

      {/* Featured post skeleton */}
      <div className="skeleton" style={{ height: 420, borderRadius: 16, marginBottom: 48 }} />

      {/* Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 28 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton" style={{ aspectRatio: "16/9", borderRadius: 12, marginBottom: 12 }} />
            <div className="skeleton" style={{ height: 12, width: 80, marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 20, width: "85%", marginBottom: 6 }} />
            <div className="skeleton" style={{ height: 20, width: "65%", marginBottom: 12 }} />
            <div className="skeleton" style={{ height: 14, width: "90%", marginBottom: 4 }} />
            <div className="skeleton" style={{ height: 14, width: "70%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
