import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  FlaskConical,
  Package,
  Sparkles,
  SprayCan,
  Star,
  Truck,
} from "lucide-react";
import {
  ProductAddToCart,
  ProductAddToWishlist,
} from "@/components/product/product-quick-action";
import { ProductCard } from "@/components/product/product-card";
import { getHomeData, getTrendingProducts } from "@/lib/store";
import { discountPercent, excerpt, formatCurrency, imageUrl } from "@/lib/utils";
import { getStoryCardDisplay } from "@/lib/post-display";
import { PromoSlideshow } from "@/components/home/promo-slideshow";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lumi Beauty — Mỹ phẩm cao cấp cho phụ nữ",
  description: "Khám phá bộ sưu tập mỹ phẩm cao cấp: Skincare, Makeup, Serum, Cleanser, Nước hoa. Tỏa sáng mỗi ngày cùng Lumi Beauty.",
};

const HERO_FALLBACK =
  "/images/home-hero-google-choice.png";

const FALLBACK_QUICK_CATS = [
  { href: "/shop?category=skincare", label: "Chăm Sóc Da", Icon: Star },
  { href: "/shop?category=serum-essence", label: "Tinh Chất", Icon: FlaskConical },
  { href: "/shop?category=makeup", label: "Trang Điểm", Icon: Sparkles },
  { href: "/shop?category=fragrance", label: "Nước hoa", Icon: SprayCan },
] as const;

const ICONS = [Star, FlaskConical, Sparkles, SprayCan] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ trend?: string }>;
}) {
  const { trend } = await searchParams;
  const trendSlug =
    typeof trend === "string" && trend.length > 0 ? trend : "all";

  const [data, trendingProducts] = await Promise.all([
    getHomeData(),
    getTrendingProducts(trendSlug === "all" ? undefined : trendSlug, 10),
  ]);

  const reviewRows = await prisma.review.findMany({
    where: { status: "approved", rating: { gte: 4 }, body: { not: null } },
    orderBy: [{ createdAt: "desc" }],
    take: 30,
    select: {
      id: true,
      userId: true,
      rating: true,
      body: true,
      verified: true,
      createdAt: true,
      user: { select: { name: true } },
      product: { select: { name: true, slug: true } },
    },
  });
  const seenQuotes = new Set<string>();
  const homeReviews = reviewRows
    .filter((r) => {
      const key = `${r.userId}|${(r.body ?? "").trim().toLowerCase()}`;
      if (seenQuotes.has(key)) return false;
      seenQuotes.add(key);
      return true;
    })
    .slice(0, 4);

  const allActiveProducts = await prisma.product.findMany({
    where: {
      isActive: true,
      status: { in: ["published", "publish", "active"] },
    },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
    },
    orderBy: { publishedAt: "desc" },
  });

  const getProductSlugByKeyword = (keyword: string, fallback: string) => {
    const p = allActiveProducts.find(prod => 
      prod.name.toLowerCase().includes(keyword.toLowerCase()) || 
      prod.slug.toLowerCase().includes(keyword.toLowerCase())
    );
    return p ? p.slug : fallback;
  };

  const promoSlides = [
    {
      src: "/images/promo-slide-1.jpeg",
      alt: "Lumi Beauty - Bộ sưu tập chăm sóc da tối ưu",
      slug: getProductSlugByKeyword("serum", getProductSlugByKeyword("skincare", "shop")),
    },
    {
      src: "/images/promo-slide-2.jpg",
      alt: "Lumi Beauty - Mỹ phẩm cao cấp chính hãng",
      slug: getProductSlugByKeyword("son", getProductSlugByKeyword("makeup", "shop")),
    },
    {
      src: "/images/promo-slide-3.jpg",
      alt: "Lumi Beauty - Liệu trình chăm sóc da khoa học",
      slug: getProductSlugByKeyword("kem-duong", getProductSlugByKeyword("moisturizer", "shop")),
    },
    {
      src: "/images/promo-slide-4.jpg",
      alt: "Lumi Beauty - Hương thơm nước hoa quyến rũ",
      slug: getProductSlugByKeyword("sauvage", getProductSlugByKeyword("perfume", "shop")),
    }
  ];

  const heroBanner = data.banners.find((b) => b.location === "hero");
  const hero = data.heroProducts[0];
  const mediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
  const dbHeroImage = heroBanner?.image || imageUrl(hero?.images[0]?.path);
  // Only use DB image when media base URL is configured (avoids broken /storage/ paths locally)
  const heroImage = (mediaBase && dbHeroImage) ? dbHeroImage : HERO_FALLBACK;
  const heroTitle = heroBanner?.title || hero?.name || "Lumi Beauty";
  const heroLink = heroBanner?.link ?? (hero ? `/product/${hero.slug}` : "/shop");
  const heroCta = heroBanner?.ctaText || "Khám Phá Ngay";

  const flashCandidates = data.featuredProducts.filter(
    (p) =>
      p.compareAtPriceMin != null &&
      p.priceMin != null &&
      p.compareAtPriceMin > p.priceMin,
  );
  const flashProducts =
    flashCandidates.length > 0 ? flashCandidates : data.featuredProducts;

  const tabItems = [
    { slug: "all", label: "Tất cả" },
    ...data.categories.slice(0, 4).map((c) => ({
      slug: c.slug,
      label: c.name,
    })),
  ];

  const quickCats =
    data.categories.length > 0
      ? data.categories.slice(0, 4).map((c, i) => ({
          key: c.slug,
          href: `/shop?category=${encodeURIComponent(c.slug)}`,
          label: c.name,
          Icon: ICONS[i % ICONS.length]!,
        }))
      : FALLBACK_QUICK_CATS.map((c) => ({ key: c.label, ...c }));

  const bentoLeft = data.heroProducts[1] ?? data.featuredProducts[0];
  const bentoTop = data.heroProducts[2] ?? data.featuredProducts[1];
  const bentoSmall = data.newestProducts.slice(0, 2);

  return (
    <div className="home-root home-body">
      <section className="home-hero">
        <Image
          className="home-hero__img"
          src={heroImage}
          alt={heroTitle}
          fill
          sizes="100vw"
          priority
          unoptimized
          style={{ objectFit: "cover" }}
        />
        <div className="home-hero__overlay" />
        <div className="home-hero__text">
          <div className="home-hero__card">
            <span className="home-hero__kicker">LUMI BEAUTY</span>
            <h1 className="home-display home-hero__title">{heroTitle}</h1>
            <p className="home-hero__lead">
              Lumi Beauty mang đến mỹ phẩm chính hãng và bí quyết chăm sóc da chuyên sâu. Khám phá bộ sưu tập skincare, makeup và nước hoa phù hợp mọi làn da.
            </p>
            {heroLink ? (
              <Link href={heroLink} className="home-hero__cta-btn">
                {heroCta}
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <div className="container-shell home-section home-showcase-section">
        <nav className="home-cat-row scroll-reveal" aria-label="Danh mục nhanh">
          {quickCats.map(({ key, href, label, Icon }) => (
            <Link key={key} href={href} className="home-cat-item">
              <span className="home-cat-icon">
                <Icon size={22} strokeWidth={1.25} />
              </span>
              <span className="home-cat-label">{label}</span>
            </Link>
          ))}
        </nav>

        <section className="home-bento scroll-reveal" aria-label="Bộ sưu tập">
          <Link
            href={bentoLeft ? `/product/${bentoLeft.slug}` : "/shop"}
            className="home-bento__tall"
          >
            <Image
              src={
                imageUrl(bentoLeft?.images[0]?.path) ??
                "https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=800&q=80"
              }
              alt=""
              fill
              sizes="(max-width: 768px) 50vw, 30vw"
              className="home-bento__img"
              style={{ objectFit: "cover" }}
            />
            <span className="home-bento__btn">Xem ngay</span>
          </Link>
          <div className="home-bento__right">
            <Link
              href={bentoTop ? `/product/${bentoTop.slug}` : "/shop"}
              className="home-bento__wide"
            >
              <Image
                src={
                  imageUrl(bentoTop?.images[0]?.path) ??
                  "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=80"
                }
                alt=""
                fill
                sizes="(max-width: 768px) 100vw, 60vw"
                className="home-bento__img"
                style={{ objectFit: "cover" }}
              />
              <span className="home-bento__btn">Xem ngay</span>
            </Link>
            <div className="home-bento__pair">
              {bentoSmall.map((p) => (
                <Link
                  key={p.id.toString()}
                  href={`/product/${p.slug}`}
                  className="home-bento__small"
                >
                  <Image
                    src={
                      imageUrl(p.images[0]?.path) ??
                      "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80"
                    }
                    alt={p.name}
                    fill
                    sizes="(max-width: 768px) 50vw, 20vw"
                    className="home-bento__img"
                    style={{ objectFit: "cover" }}
                  />
                  <span className="home-bento__btn">Xem ngay</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section className="home-section home-section--tight scroll-reveal">
        <div className="container-shell home-product-wide">
          <div className="home-section-head">
            <h2 className="home-display home-section-title">Flash Sale</h2>
            <Link href="/shop" className="home-link-all">
              Xem tất cả
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="home-flash-track home-flash-track--balanced">
            {flashProducts.map((product) => (
              <div key={product.id.toString()} className="home-flash-card home-flash-card--compact">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section scroll-reveal">
        <div className="container-shell home-product-wide">
          <h2 className="home-display home-section-title home-section-title--center">
            Xu Hướng Làm Đẹp
          </h2>
          <div className="home-tabs" role="tablist">
            {tabItems.map((tab) => {
              const active =
                tab.slug === trendSlug ||
                (trendSlug === "all" && tab.slug === "all");
              const href =
                tab.slug === "all" ? "/" : `/?trend=${encodeURIComponent(tab.slug)}`;
              return (
                <Link
                  key={tab.slug}
                  href={href}
                  className={`home-tab ${active ? "home-tab--active" : ""}`}
                  scroll={false}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
          <div className="home-trend-grid">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id.toString()} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="home-services scroll-reveal">
        <div className="container-shell home-services__inner">
          <div className="home-service">
            <Truck className="home-service__icon" size={28} strokeWidth={1.25} />
            <div>
              <p className="home-service__title">Miễn phí vận chuyển</p>
              <p className="home-service__desc">Cho đơn từ 500.000đ</p>
            </div>
          </div>
          <div className="home-service">
            <Package className="home-service__icon" size={28} strokeWidth={1.25} />
            <div>
              <p className="home-service__title">Đổi trả dễ dàng</p>
              <p className="home-service__desc">Trong vòng 7 ngày</p>
            </div>
          </div>
          <div className="home-service">
            <Sparkles className="home-service__icon" size={28} strokeWidth={1.25} />
            <div>
              <p className="home-service__title">Tư vấn làm đẹp 24/7</p>
              <p className="home-service__desc">Chuyên gia luôn sẵn sàng</p>
            </div>
          </div>
        </div>
      </section>

      <section className="home-section scroll-reveal">
        <div className="container-shell">
          <div className="home-promo-frame">
            <div className="home-promo">
              <div className="home-promo__visual">
                <PromoSlideshow slides={promoSlides} />
              </div>
              <div className="home-promo__copy">
                <span className="home-kicker">Bộ sưu tập mỹ phẩm cao cấp</span>
                <h2 className="home-display home-promo__title">
                  Lựa chọn trang điểm
                  <br />
                  và dưỡng da
                </h2>
                <p className="home-promo__subtitle">
                  Những sản phẩm sang trọng, phù hợp phong cách hiện đại và làn da châu Á.
                </p>
                <Link href="/shop" className="home-promo__btn">
                  Xem ngay
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="home-section home-section--tight scroll-reveal">
        <div className="container-shell home-product-wide">
          <div className="home-row-head">
            <div>
              <h2 className="home-display home-section-title">Chăm Sóc Da Yêu Thích</h2>
              <p className="home-row-desc">
                Những sản phẩm chăm sóc da được yêu thích nhất từ bộ sưu tập của chúng tôi.
              </p>
            </div>
            <Link href="/shop?category=skincare" className="home-link-all">
              Xem tất cả
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="home-flash-track home-flash-track--balanced">
            {data.featuredProducts.slice(0, 6).map((product) => (
              <div key={product.id.toString()} className="home-flash-card home-flash-card--compact">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section home-section--tight scroll-reveal">
        <div className="container-shell home-product-wide">
          <div className="home-row-head">
            <div>
              <h2 className="home-display home-section-title">Mới về tuần này</h2>
              <p className="home-row-desc">Sản phẩm mới nhất vừa cập bến, đừng bỏ lỡ.</p>
            </div>
            <Link href="/shop" className="home-link-all">
              Xem tất cả
              <ArrowRight size={16} />
            </Link>
          </div>
          <div className="home-flash-track home-flash-track--balanced">
            {data.newestProducts.map((product) => (
              <div key={product.id.toString()} className="home-flash-card home-flash-card--compact">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section scroll-reveal">
        <div className="container-shell">
          <h2 className="home-display home-section-title home-section-title--center">
            Khách hàng đánh giá
          </h2>
          {homeReviews.length ? (
            <div className={`home-testimonials ${homeReviews.length === 1 ? "home-testimonials--single" : ""}`}>
              {homeReviews.map((r) => {
                const words = r.user.name.trim().split(/\s+/);
                const initials = ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1]![0] : "")).toUpperCase();
                return (
                  <figure key={r.id.toString()} className="home-quote">
                    <div className="home-quote__author">
                      <div className="home-quote__avatar">{initials}</div>
                      <div className="home-quote__info">
                        <span className="home-quote__name">{r.user.name}</span>
                        <span className="home-quote__location">
                          {r.createdAt ? new Intl.DateTimeFormat("vi-VN").format(r.createdAt) : ""}
                        </span>
                      </div>
                      <div className="home-stars" aria-label={`${r.rating} sao`}>
                        {"★".repeat(r.rating)}
                        {"☆".repeat(5 - r.rating)}
                      </div>
                    </div>
                    <blockquote>{excerpt(r.body ?? "", 220)}</blockquote>
                    <figcaption>
                      {r.verified ? (
                        <span className="home-quote__verified">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          Đã xác nhận mua hàng
                        </span>
                      ) : (
                        <span />
                      )}
                      <Link href={`/product/${r.product.slug}`} className="home-text-link home-text-link--small">
                        Xem sản phẩm
                      </Link>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          ) : (
            <p className="home-testimonials__empty">Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ cảm nhận sau khi mua hàng!</p>
          )}
        </div>
      </section>

      {data.posts.length > 0 ? (
      <section className="home-section home-section--news scroll-reveal">
        <div className="container-shell">
          <h2 className="home-display home-section-title home-section-title--center">
            Blog Làm Đẹp
          </h2>
          <p className="home-news__intro">
            Cập nhật xu hướng skincare, makeup và review mỹ phẩm được yêu thích nhất. Tin tức chuyên sâu giúp bạn sành điệu hơn mỗi ngày.
          </p>
          <div className="home-news-grid">
            {data.posts.slice(0, 2).map((post) => {
              const d = getStoryCardDisplay(post);
              return (
              <article key={post.id.toString()} className="home-news-card">
                <Link href={`/stories/${post.slug}`} className="home-news-card__media">
                  <Image
                    src={d.image}
                    alt={post.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    style={{ objectFit: "cover" }}
                  />
                </Link>
                <div className="home-news-card__body">
                  <h3 className="home-news-card__title">
                    <Link href={`/stories/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="home-news-card__excerpt">{excerpt(post.body, 140)}</p>
                  <Link href={`/stories/${post.slug}`} className="home-text-link">
                    Xem thêm
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
              );
            })}
          </div>
        </div>
      </section>
      ) : null}

      <section className="home-section home-insta scroll-reveal">
        <div className="container-shell">
          <h2 className="home-display home-section-title home-section-title--center">
            Instagram
          </h2>
          <p className="home-insta__hint">Theo dõi @lumibeauty.vn để cập nhật xu hướng làm đẹp</p>
          <div className="home-insta__grid">
            {[
              "/images/instagram/insta_1.png",
              "/images/instagram/insta_2.png",
              "/images/instagram/insta_3.png",
              "/images/instagram/insta_4.png",
              "/images/instagram/insta_5.png",
              "/images/instagram/insta_6.png"
            ].map((src, i) => (
              <div key={i} className="home-insta__cell relative overflow-hidden aspect-square rounded-lg group" style={{ position: "relative" }}>
                <Image
                  src={src}
                  alt={`Instagram photo ${i + 1}`}
                  fill
                  sizes="(max-width: 768px) 33vw, 16vw"
                  style={{ objectFit: "cover" }}
                  className="transition-transform duration-500 group-hover:scale-108"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
