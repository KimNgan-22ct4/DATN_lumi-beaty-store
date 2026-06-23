import Link from "next/link";
import { Suspense } from "react";
import { ProductCard } from "@/components/product/product-card";
import { SearchBar } from "@/components/ui/search-bar";
import { getCatalogData } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Tìm kiếm — Lumi Beauty" };

function firstStr(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof firstStr(params.q) === "string" ? firstStr(params.q) : undefined;
  const sort = "default";
  const page = 1;

  const data = await getCatalogData({ query: q, page, sort });
  const hasQuery = q && q.trim().length > 0;

  const start = data.total === 0 ? 0 : 1;
  const end = data.products.length;

  return (
    <div className="search-page-container">
      <header className="search-hero">
        <div className="search-hero__content container-shell">
          <nav className="search-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Trang chủ</Link>
            <span aria-hidden> / </span>
            <span className="current">Tìm kiếm</span>
          </nav>
          <h1 className="search-hero__title">
            {hasQuery ? (
              <>
                Kết quả tìm kiếm cho <span className="text-highlight">“{q}”</span>
              </>
            ) : (
              "Tìm kiếm sản phẩm"
            )}
          </h1>
          <p className="search-hero__subtitle">
            Khám phá các dòng mỹ phẩm chính hãng, chăm sóc da & trang điểm cao cấp từ Lumi Beauty.
          </p>
          <div className="search-hero__bar-wrap">
            <Suspense>
              <SearchBar
                defaultValue={q}
                placeholder="Tìm sản phẩm mỹ phẩm, skincare, makeup…"
                size="large"
              />
            </Suspense>
          </div>
        </div>
      </header>

      <div className="search-results-section container-shell">
        <div className="search-page__main-wrap">
          {hasQuery ? (
            <>
              <div className="search-results-toolbar">
                <p className="search-results-count">
                  {data.total > 0 ? (
                    <>
                      Tìm thấy <strong className="text-rose-600">{data.total}</strong> sản phẩm cho <strong className="text-zinc-800">“{q}”</strong>
                    </>
                  ) : (
                    <>
                      Không tìm thấy kết quả cho <strong>“{q}”</strong>
                    </>
                  )}
                </p>
              </div>

              {data.products.length ? (
                <>
                  <section className={`product-grid shop-plp-grid shop-plp-grid--cols-4`}>
                    {data.products.map((product) => (
                      <ProductCard
                        key={product.id.toString()}
                        product={product}
                        variant="catalog"
                      />
                    ))}
                  </section>

                  <div className="shop-plp-load">
                    <p className="shop-plp-load__text">
                      Hiển thị <strong>{start}–{end}</strong> trong{" "}
                      <strong>{data.total}</strong> sản phẩm
                    </p>
                    <div className="shop-plp-progress">
                      <span style={{ width: "100%" }} />
                    </div>
                  </div>
                </>
              ) : (
                <section className="search-page__empty">
                  <div className="search-page__empty-icon" aria-hidden>🔍</div>
                  <h2 className="search-page__empty-title">
                    Không tìm thấy sản phẩm phù hợp
                  </h2>
                  <p className="search-page__empty-sub">
                    Thử từ khóa khác, hoặc duyệt danh mục sản phẩm của chúng tôi.
                  </p>
                  <div className="search-page__empty-links">
                    <Link href="/shop" className="btn-primary">
                      Xem tất cả sản phẩm
                    </Link>
                    <Link href="/" className="btn-secondary">
                      Về trang chủ
                    </Link>
                  </div>
                </section>
              )}
            </>
          ) : (
            <section className="search-page__suggestions">
              <h2 className="search-page__suggestions-title">Gợi ý tìm kiếm</h2>
              <div className="search-page__suggestion-tags">
                {["Chăm Sóc Da", "Serum", "Trang Điểm", "Kem Nền", "Nước hoa", "Sữa Rửa Mặt", "Kem Chống Nắng", "Dưỡng ẩm"].map((tag) => (
                  <Link
                    key={tag}
                    href={`/search?q=${encodeURIComponent(tag)}`}
                    className="search-page__suggestion-tag"
                  >
                    {tag}
                  </Link>
                ))}
              </div>

              {data.products.length > 0 && (
                <>
                  <h2 className="search-page__suggestions-title" style={{ marginTop: "3.5rem" }}>
                    Sản phẩm nổi bật
                  </h2>
                  <section className="product-grid shop-plp-grid shop-plp-grid--cols-4">
                    {data.products.slice(0, 8).map((product) => (
                      <ProductCard
                        key={product.id.toString()}
                        product={product}
                        variant="catalog"
                      />
                    ))}
                  </section>
                  <div style={{ marginTop: "2.5rem", textAlign: "center" }}>
                    <Link href="/shop" className="btn-secondary">
                      Xem tất cả sản phẩm →
                    </Link>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
