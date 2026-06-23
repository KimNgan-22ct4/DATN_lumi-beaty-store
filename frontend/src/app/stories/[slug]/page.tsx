import { notFound } from "next/navigation";
import { getPostData, getHomeData, getCatalogData } from "@/lib/store";
import { formatCompactDate, formatCurrency, imageUrl } from "@/lib/utils";
import { ProductCard } from "@/components/product/product-card";
import Image from "next/image";
import Link from "next/link";

export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function inlineMarkdown(value: string) {
  return escapeHtml(value).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function renderStoryContent(body: string | null, perfumes: any[]) {
  if (!body) return <p>Bài viết này đang chờ nội dung chi tiết hơn.</p>;
  const normalized = body.replace(/\r\n/g, "\n").trim();

  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const chanelProduct = perfumes.find((p) => p.name.toLowerCase().includes("chanel"));
  const diorProduct = perfumes.find(
    (p) => p.name.toLowerCase().includes("dior") || p.name.toLowerCase().includes("sauvage"),
  );
  const ckProduct = perfumes.find(
    (p) =>
      p.name.toLowerCase().includes("calvin") ||
      p.name.toLowerCase().includes("ck") ||
      p.name.toLowerCase().includes("klein"),
  );

  return (
    <div className="story-content-flow flex flex-col gap-6">
      {blocks.map((block, idx) => {
        const has1 = block.includes("1. NHÓM HƯƠNG HOA CỎ") || block.startsWith("1.");
        const has2 = block.includes("2. NHÓM HƯƠNG GỖ") || block.startsWith("2.");
        const has3 = block.includes("3. NHÓM HƯƠNG CAM CHANH") || block.startsWith("3.");

        if (has1) {
          return (
            <div key={idx} className="story-section-row">
              <div className="story-section-row__text">
                <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(block) }} />
              </div>
              {chanelProduct && (
                <div className="story-section-row__card flex justify-center flex-shrink-0">
                  <div className="w-[190px] md:w-[210px]">
                    <ProductCard product={chanelProduct} variant="catalog" />
                  </div>
                </div>
              )}
            </div>
          );
        }

        if (has2) {
          return (
            <div key={idx} className="story-section-row story-section-row--reverse">
              {diorProduct && (
                <div className="story-section-row__card flex justify-center flex-shrink-0 order-2 md:order-1">
                  <div className="w-[190px] md:w-[210px]">
                    <ProductCard product={diorProduct} variant="catalog" />
                  </div>
                </div>
              )}
              <div className="story-section-row__text order-1 md:order-2">
                <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(block) }} />
              </div>
            </div>
          );
        }

        if (has3) {
          return (
            <div key={idx} className="story-section-row">
              <div className="story-section-row__text">
                <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(block) }} />
              </div>
              {ckProduct && (
                <div className="story-section-row__card flex justify-center flex-shrink-0">
                  <div className="w-[190px] md:w-[210px]">
                    <ProductCard product={ckProduct} variant="catalog" />
                  </div>
                </div>
              )}
            </div>
          );
        }

        let html = inlineMarkdown(block);
        if (block.startsWith("###")) {
          return <h2 key={idx} dangerouslySetInnerHTML={{ __html: html.replace(/^###\s*/, "") }} />;
        }
        return <p key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPostData(slug);
  if (!data) return { title: "Blog Làm Đẹp — Lumi Beauty" };
  return {
    title: `${data.post.title} — Lumi Beauty`,
    description: data.post.excerpt ?? undefined,
  };
}

export default async function StoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, home] = await Promise.all([
    getPostData(slug),
    getHomeData(),
  ]);
  if (!data) notFound();

  // Gợi ý sản phẩm thông minh dựa trên nội dung bài viết
  let categorySlug: string | undefined = undefined;
  let sidebarTitle = "Sản phẩm nổi bật";
  const titleLower = data.post.title.toLowerCase();
  const bodyLower = (data.post.body ?? "").toLowerCase();

  if (
    titleLower.includes("nước hoa") ||
    titleLower.includes("mùi hương") ||
    titleLower.includes("perfume") ||
    titleLower.includes("fragrance") ||
    bodyLower.includes("nước hoa") ||
    bodyLower.includes("mùi hương")
  ) {
    categorySlug = "fragrance";
    sidebarTitle = "Nước hoa gợi ý cho bạn";
  } else if (
    titleLower.includes("skincare") ||
    titleLower.includes("mặt") ||
    titleLower.includes("da") ||
    bodyLower.includes("skincare") ||
    bodyLower.includes("da mặt") ||
    bodyLower.includes("dưỡng da")
  ) {
    categorySlug = "skincare";
    sidebarTitle = "Sản phẩm dưỡng da khuyên dùng";
  } else if (
    titleLower.includes("makeup") ||
    titleLower.includes("trang điểm") ||
    bodyLower.includes("makeup") ||
    bodyLower.includes("trang điểm")
  ) {
    categorySlug = "makeup";
    sidebarTitle = "Sản phẩm trang điểm gợi ý";
  }

  let sidebarProducts = home?.featuredProducts?.slice(0, 4) || [];
  let allPerfumes: any[] = [];
  if (categorySlug) {
    try {
      const catalog = await getCatalogData({ categorySlug });
      if (catalog && catalog.products && catalog.products.length > 0) {
        sidebarProducts = catalog.products.slice(0, 4);
        allPerfumes = catalog.products;
      }
    } catch (err) {
      console.error("Error loading sidebar products:", err);
    }
  }

  const minutes = Math.max(3, Math.ceil((data.post.body?.length ?? 0) / 900));

  // Hiển thị sản phẩm mới ở phía dưới
  const recommendedProducts = home?.newestProducts?.slice(0, 5) || [];

  return (
    <div className="story-detail container-shell grid gap-6 px-0 py-6 md:gap-8 md:py-10">
      <section className="story-detail__hero">
        <span className="marketing-text">{formatCompactDate(data.post.publishedAt)}</span>
        <h1 className="section-title">{data.post.title}</h1>
        {data.post.excerpt ? (
          <p className="story-detail__excerpt">{data.post.excerpt}</p>
        ) : null}
      </section>

      <div className="story-detail__layout-wrap">
        <article className="story-detail__article panel content-shell p-5 md:p-8">
          <div className="story-detail__meta">
            <span>Blog làm đẹp</span>
            <span>{minutes} phút đọc</span>
          </div>
          <div className="content-body story-detail__body">
            {renderStoryContent(data.post.body, allPerfumes.length ? allPerfumes : sidebarProducts)}
          </div>
        </article>

        {sidebarProducts.length > 0 && (
          <aside className="story-detail__sidebar">
            <div className="story-sidebar__card panel p-4 md:p-6">
              <h3 className="story-sidebar__title">
                {sidebarTitle}
              </h3>
              <div className="story-sidebar__products">
                {sidebarProducts.map((product) => {
                  const img = imageUrl(product.images?.[0]?.path);
                  const meta = (product.meta ?? {}) as Record<string, unknown>;
                  const brand = typeof meta.brand === "string" ? meta.brand : "Lumi Beauty";
                  return (
                    <div
                      key={product.id.toString()}
                      className="story-sidebar__item flex gap-3.5 items-center p-2.5 rounded-lg hover:bg-rose-50/50 transition-colors"
                    >
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-24 h-32 relative flex-shrink-0 bg-zinc-50 rounded-lg overflow-hidden border border-zinc-100 block shadow-sm"
                        tabIndex={-1}
                      >
                        {img ? (
                          <Image src={img} alt={product.name} fill className="object-cover" />
                        ) : (
                          <span className="text-xs text-zinc-400 flex items-center justify-center h-full">Lumi</span>
                        )}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <span className="text-[11px] text-rose-600 font-extrabold uppercase tracking-wider block">
                          {brand}
                        </span>
                        <Link
                          href={`/product/${product.slug}`}
                          className="text-[15px] font-bold text-zinc-800 hover:text-rose-500 transition-colors line-clamp-2 block leading-snug mt-0.5"
                        >
                          {product.name}
                        </Link>
                        <span className="text-[15px] font-black text-rose-600 mt-1 block">
                          {formatCurrency(product.priceMin)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>

      {recommendedProducts.length > 0 && (
        <section className="story-detail__products">
          <h2 className="story-detail__products-title">Sản phẩm khuyên dùng từ Lumi Beauty</h2>
          <div className="story-detail__products-grid">
            {recommendedProducts.map((product) => (
              <ProductCard key={product.id.toString()} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
