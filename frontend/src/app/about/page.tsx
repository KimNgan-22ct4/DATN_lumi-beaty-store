import Link from "next/link";
import Image from "next/image";
import {
  Banknote,
  CreditCard,
  Heart,
  LayoutGrid,
  Search,
  Truck,
  User2,
} from "lucide-react";

export const metadata = {
  title: "Giới thiệu — Lumi Beauty",
  description: "Tìm hiểu về Lumi Beauty — thương hiệu mỹ phẩm cao cấp dành cho phụ nữ Việt Nam.",
};
export const dynamic = "force-dynamic";
import { ProductCard } from "@/components/product/product-card";
import { getCurrentUser } from "@/lib/auth";
import { getHeaderCounts, getHomeData, getPageData } from "@/lib/store";
import { imageUrl } from "@/lib/utils";

const HERO_FALLBACK =
  "https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=1600&q=82";

export default async function AboutPage() {
  const [page, home, counts, user] = await Promise.all([
    getPageData("about"),
    getHomeData(),
    getHeaderCounts(),
    getCurrentUser(),
  ]);

  const heroPath =
    home.heroProducts[1]?.images[0]?.path ??
    home.heroProducts[0]?.images[0]?.path;
  const heroImage = imageUrl(heroPath) ?? HERO_FALLBACK;

  const promoTiles = [
    { key: "p1", src: "/images/images_2.jpg" },
    { key: "p2", src: "/images/images_2.jpg" },
    { key: "p3", src: "/images/images_2.jpg" },
  ];

  return (
    <div className="about-page">
      <header className="about-page__masthead">
        <h1 className="about-page__title">{page?.title ?? "Giới thiệu"}</h1>
        <nav className="about-page__crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden> / </span>
          <span>Giới thiệu</span>
        </nav>
      </header>

      <section className="about-page__hero" style={{ position: "relative" }}>
        <Image src={heroImage} alt="" className="about-page__hero-img" fill sizes="100vw" unoptimized />
      </section>

      <nav className="about-page__quick" aria-label="Lối tắt">
        <Link href="/shop" className="about-page__quick-item">
          <LayoutGrid size={22} strokeWidth={1.25} />
          <span>Sản phẩm</span>
        </Link>
        <Link href={user ? "/account" : "/login"} className="about-page__quick-item">
          <User2 size={22} strokeWidth={1.25} />
          <span>Tài khoản</span>
        </Link>
        <Link href="/search" className="about-page__quick-item">
          <Search size={22} strokeWidth={1.25} />
          <span>Tìm kiếm</span>
        </Link>
        <Link href="/wishlist" className="about-page__quick-item">
          <span className="about-page__quick-iconwrap">
            <Heart size={22} strokeWidth={1.25} />
            <span className="about-page__quick-count">{counts.wishlistCount}</span>
          </span>
          <span>Yêu Thích</span>
        </Link>
      </nav>

      <div className="container-shell about-page__container">
        <section className="about-page__intro">
          {page?.body ? (
            <div
              className="about-page__intro-html content-body"
              dangerouslySetInnerHTML={{ __html: page.body }}
            />
          ) : (
            <>
              <p>
                <strong>Lumi Beauty</strong> là thương hiệu mỹ phẩm cao cấp dành riêng cho phụ nữ
                Việt Nam, được thành lập với sứ mệnh mang đến những sản phẩm làm đẹp chính hãng,
                chất lượng quốc tế với trải nghiệm mua sắm tiện lợi và uy tín nhất.
              </p>
              <p>
                Chúng tôi tuyển chọn kỹ lưỡng từ các thương hiệu hàng đầu thế giới như La Mer,
                SK-II, Charlotte Tilbury, NARS, MAC, Chanel — đảm bảo 100% hàng chính hãng, có tem
                chống giả và chế độ đổi trả minh bạch. Slogan <em>Tỏa sáng mỗi ngày</em> là cam
                kết của Lumi Beauty với mỗi khách hàng.
              </p>
            </>
          )}
        </section>

        <section className="about-page__services">
          <div className="about-page__service">
            <Truck className="about-page__service-icon" size={26} strokeWidth={1.25} />
            <p>Miễn phí vận chuyển cho đơn hàng từ 500K</p>
          </div>
          <div className="about-page__service">
            <Banknote className="about-page__service-icon" size={26} strokeWidth={1.25} />
            <p>100% hàng chính hãng — hoàn tiền nếu không đúng</p>
          </div>
          <div className="about-page__service">
            <CreditCard className="about-page__service-icon" size={26} strokeWidth={1.25} />
            <p>Hỗ trợ nhiều phương thức thanh toán linh hoạt</p>
          </div>
        </section>

        <section className="about-page__promo" style={{ position: "relative" }}>
          <Image
            src="/images/about_page_new_promo_banner.png"
            alt="Lumi Beauty Banner"
            fill
            sizes="100vw"
            priority
            unoptimized
            className="about-page__promo-bg-img"
          />
          <div className="about-page__promo-overlay" />
          <div className="about-page__promo-content">
            <p className="about-page__promo-kicker">LUMI BEAUTY</p>
            <h2 className="about-page__promo-title">
              TỎA SÁNG
              <br />
              MỖI MỘT
              <br />
              KHOẢNH KHẮC
            </h2>
            <p className="about-page__promo-desc">
              Khám phá bộ sưu tập mỹ phẩm và công cụ làm đẹp chuyên nghiệp được thiết kế riêng để tôn vinh vẻ đẹp tự nhiên của bạn.
            </p>
            <Link href="/shop" className="about-page__pill-btn about-page__pill-btn--promo">
              Mua ngay
            </Link>
          </div>
        </section>

        <section className="about-page__bestsellers">
          <p className="about-page__bestsellers-kicker">Lumi Beauty</p>
          <div className="about-page__bestsellers-head">
            <h2 className="about-page__bestsellers-title">Sản phẩm bán chạy</h2>
            <Link href="/shop" className="about-page__pill-btn about-page__pill-btn--ghost">
              Xem ngay
            </Link>
          </div>
          <div className="about-page__product-grid">
            {home.featuredProducts.slice(0, 5).map((product) => (
              <ProductCard key={product.id.toString()} product={product} />
            ))}
          </div>
        </section>

        <section className="about-page__instagram scroll-reveal">
          <h2 className="about-page__instagram-title">@lumibeauty.vn</h2>
          <p className="about-page__instagram-hint">
            Theo dõi để xem lookbook và drop sản phẩm mới nhất
          </p>
          <div className="about-page__instagram-grid">
            {[
              "https://images.unsplash.com/photo-1596462502278-27bfdc403348?q=80&w=400&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=400&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=400&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?q=80&w=400&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1556228578-8c89e6adf883?q=80&w=400&auto=format&fit=crop",
              "https://images.unsplash.com/photo-1612817288484-6f916006741a?q=80&w=400&auto=format&fit=crop"
            ].map((src, i) => (
              <div key={i} className="about-page__instagram-cell relative overflow-hidden aspect-square rounded-lg group" style={{ position: "relative" }}>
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
        </section>
      </div>
    </div>
  );
}
