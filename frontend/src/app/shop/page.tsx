import Link from "next/link";
import { ProductCard } from "@/components/product/product-card";
import { ShopPlpRightColumn } from "@/components/shop/shop-plp-right-column";
import { ShopPlpSidebar } from "@/components/shop/shop-plp-sidebar";
import { getCatalogData, getShopPlpMetadata } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sản phẩm — Lumi Beauty" };

function splitComma(s: string | undefined) {
  if (!s) return [];
  return [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))];
}

function firstStr(v: string | string[] | undefined) {
  if (Array.isArray(v)) return v[0];
  return v;
}

function buildShopQuery(
  base: {
    cats?: string;
    category?: string;
    tag?: string;
    q?: string;
    sort?: string;
    priceMin?: string;
    priceMax?: string;
    colors?: string;
    sizes?: string;
    rating?: string;
  },
  overrides: Record<string, string | number | undefined | null>,
) {
  const qs = new URLSearchParams();
  const m: Record<string, string | number | undefined | null> = { ...base, ...overrides };
  if (m.cats) qs.set("cats", String(m.cats));
  if (m.category) qs.set("category", String(m.category));
  if (m.tag) qs.set("tag", String(m.tag));
  if (m.q) qs.set("q", String(m.q));
  if (m.sort && m.sort !== "default" && m.sort !== "newest") qs.set("sort", String(m.sort));
  if (m.priceMin != null && m.priceMin !== "") qs.set("priceMin", String(m.priceMin));
  if (m.priceMax != null && m.priceMax !== "") qs.set("priceMax", String(m.priceMax));
  if (m.colors) qs.set("colors", String(m.colors));
  if (m.sizes) qs.set("sizes", String(m.sizes));
  if (m.rating) qs.set("rating", String(m.rating));
  if (m.page != null && Number(m.page) !== 1) qs.set("page", String(m.page));
  const s = qs.toString();
  return s ? `/shop?${s}` : "/shop";
}

/** Số trang hiển thị: 1 … 4 5 [6] 7 8 … 25 (null = dấu …) */
function pageList(current: number, total: number): Array<number | null> {
  const set = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((n) => set.add(n));
  const pages = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  pages.forEach((n, i) => {
    if (i > 0 && n - pages[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const catsStr = firstStr(params.cats);
  const categorySlugs = splitComma(catsStr);
  const legacyCategory =
    typeof firstStr(params.category) === "string" ? firstStr(params.category) : undefined;
  const tag = typeof firstStr(params.tag) === "string" ? firstStr(params.tag) : undefined;
  const q = typeof firstStr(params.q) === "string" ? firstStr(params.q) : undefined;
  const sortRaw = firstStr(params.sort);
  const sort = sortRaw && sortRaw.length ? sortRaw : "default";
  const page = Number(typeof firstStr(params.page) === "string" ? firstStr(params.page) : "1");
  const priceMinStr = firstStr(params.priceMin);
  const priceMaxStr = firstStr(params.priceMax);
  const priceMin = priceMinStr != null ? Number(priceMinStr) : undefined;
  const priceMax = priceMaxStr != null ? Number(priceMaxStr) : undefined;
  const colorTokens = splitComma(firstStr(params.colors));
  const sizeTokens = splitComma(firstStr(params.sizes));
  const ratingStr = firstStr(params.rating);
  const rating = ratingStr != null ? Number(ratingStr) : undefined;

  const [meta, data] = await Promise.all([
    getShopPlpMetadata(),
    getCatalogData({
      categorySlugs: categorySlugs.length ? categorySlugs : undefined,
      categorySlug:
        legacyCategory && categorySlugs.length === 0 ? legacyCategory : undefined,
      tagSlug: tag,
      query: q,
      page,
      sort,
      priceMin: Number.isFinite(priceMin) ? priceMin : undefined,
      priceMax: Number.isFinite(priceMax) ? priceMax : undefined,
      colorTokens: colorTokens.length ? colorTokens : undefined,
      sizeTokens: sizeTokens.length ? sizeTokens : undefined,
      rating: Number.isFinite(rating) ? rating : undefined,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const queryBase: Record<string, string | number | undefined | null> = {
    cats: categorySlugs.length ? categorySlugs.join(",") : undefined,
    category: legacyCategory && categorySlugs.length === 0 ? legacyCategory : undefined,
    tag,
    q,
    sort,
    priceMin: priceMinStr ?? undefined,
    priceMax: priceMaxStr ?? undefined,
    colors: colorTokens.length ? colorTokens.join(",") : undefined,
    sizes: sizeTokens.length ? sizeTokens.join(",") : undefined,
    rating: ratingStr ?? undefined,
  };

  const heading =
    data.category?.name || data.tag?.name || (q ? `Kết quả: ${q}` : "Sản phẩm");

  const start = data.total === 0 ? 0 : (data.currentPage - 1) * data.pageSize + 1;
  const end = (data.currentPage - 1) * data.pageSize + data.products.length;
  const progressPct = data.total > 0 ? Math.min(100, Math.round((end / data.total) * 100)) : 0;

  const serialTree = meta.categoryTree.map((c) => ({
    slug: c.slug,
    name: c.name,
    children: c.children.map((ch) => ({ slug: ch.slug, name: ch.name })),
  }));

  const categoryCountsObj = Object.fromEntries(meta.categoryCounts);

  return (
    <div className="shop-page shop-page--plp">
      <header className="shop-page__masthead shop-page__masthead--plp">
        <h1 className="shop-page__title shop-page__title--plp">{heading}</h1>
        <nav className="shop-page__crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden> / </span>
          <span>{q ? "Tìm kiếm" : "Sản phẩm"}</span>
        </nav>
      </header>

      <div className="shop-page__plp-layout">
        <ShopPlpSidebar
          categoryTree={serialTree}
          categoryCounts={categoryCountsObj}
          priceBounds={meta.priceBounds}
          facetColors={meta.facetColors}
          facetSizes={meta.facetSizes}
          popular={meta.popular}
        />

        <div className="shop-page__plp-main-wrap">
          {data.products.length ? (
            <>
              <ShopPlpRightColumn
                start={start}
                end={end}
                total={data.total}
                currentSort={sort}
              >
                {data.products.map((product) => (
                  <ProductCard
                    key={product.id.toString()}
                    product={product}
                    variant="catalog"
                  />
                ))}
              </ShopPlpRightColumn>

              <div className="shop-plp-load">
                <p className="shop-plp-load__text">
                  Đang hiển thị{" "}
                  <strong>
                    {start}-{end}
                  </strong>{" "}
                  trong số <strong>{data.total}</strong> mục
                </p>
                <div className="shop-plp-progress" role="progressbar" aria-valuenow={progressPct}>
                  <span style={{ width: `${progressPct}%` }} />
                </div>
                {totalPages > 1 ? (
                  <div className="shop-plp-load__btn-wrap">
                    {data.currentPage > 1 ? (
                      <Link
                        href={buildShopQuery(queryBase, { page: data.currentPage - 1 })}
                        className="shop-page__load-more-btn shop-page__load-more-btn--plp shop-page__load-more-btn--back"
                      >
                        ‹ Quay lại
                      </Link>
                    ) : null}
                    {data.currentPage < totalPages ? (
                      <Link
                        href={buildShopQuery(queryBase, { page: data.currentPage + 1 })}
                        className="shop-page__load-more-btn shop-page__load-more-btn--plp"
                      >
                        Xem thêm
                      </Link>
                    ) : null}
                  </div>
                ) : null}
                {totalPages > 1 ? (
                  <nav className="shop-plp-pages" aria-label="Phân trang">
                    {pageList(data.currentPage, totalPages).map((p, i) =>
                      p === null ? (
                        <span key={`gap-${i}`} className="shop-plp-pages__gap">…</span>
                      ) : p === data.currentPage ? (
                        <span key={p} className="shop-plp-pages__item is-active" aria-current="page">{p}</span>
                      ) : (
                        <Link key={p} href={buildShopQuery(queryBase, { page: p })} className="shop-plp-pages__item">
                          {p}
                        </Link>
                      ),
                    )}
                  </nav>
                ) : null}
              </div>
            </>
          ) : (
            <section className="shop-page__empty panel grid gap-3 p-8 text-center">
              <span className="marketing-text">No result</span>
              <h2 className="text-2xl font-black uppercase tracking-[-0.05em]">
                Chưa có sản phẩm phù hợp
              </h2>
              <p className="section-copy">
                Hãy đổi bộ lọc hoặc{" "}
                <Link href="/shop" className="underline">
                  xóa bộ lọc
                </Link>
                .
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
