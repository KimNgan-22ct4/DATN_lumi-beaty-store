import Link from "next/link";
import { Menu } from "lucide-react";
import { FooterNewsletter } from "@/components/layout/footer-newsletter";
import { Logo } from "@/components/layout/logo";
import { SocialFollow } from "@/components/ui/social-follow";
import { HeaderIcons } from "@/components/layout/header-icons";
import { getCurrentUser } from "@/lib/auth";
import { getCartData, getHeaderCounts, getNavCategoryTree } from "@/lib/store";
import { ChatBox } from "@/components/ui/chat-box";

export async function StoreShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [categoryTree, counts, user, cart] = await Promise.all([
    getNavCategoryTree(),
    getHeaderCounts(),
    getCurrentUser(),
    getCartData(),
  ]);
  // Compute once on server to avoid hydration mismatch
  const copyrightYear = new Date().getFullYear();

  const restNav = [
    { href: "/skin-analysis", label: "✨ Phân Tích Da AI" },
    { href: "/about", label: "Giới thiệu" },
    { href: "/stories", label: "Blog Làm Đẹp" },
    { href: "/contact", label: "Liên hệ" },
  ];

  return (
    <div className="store-page">
      <div className="promo-bar" style={{ background: "#b03070", color: "#fff" }}>
        Miễn phí vận chuyển cho đơn hàng từ 500K • Hàng mới về mỗi tuần ✨
      </div>

      <header className="store-header">
        <div className="container-shell">
          <div className="header-top grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-3">
            {/* Left: Logo & Mobile Menu */}
            <div className="flex items-center gap-4">
              <div className="header-mobile-menu xl:hidden">
                <button className="header-icon-btn" type="button" aria-label="Menu">
                  <Menu size={20} />
                </button>
              </div>
              <div className="header-logo">
                <Logo />
              </div>
            </div>

            {/* Center: Desktop Navigation Links (Dead Center) */}
            <nav
              className="header-nav hidden xl:flex items-center justify-center gap-4 2xl:gap-8 whitespace-nowrap"
              aria-label="Điều hướng chính"
            >
              <Link href="/">Trang chủ</Link>
              <div className="mega-menu">
                <Link href="/shop" className="mega-menu__trigger">
                  Sản phẩm
                </Link>
                <div
                  className="mega-menu-panel mega-menu-panel--categories"
                  role="menu"
                  aria-label="Danh mục sản phẩm"
                >
                  <div className="mega-menu-panel__head">
                    <Link href="/shop" className="mega-menu-panel__all">
                      Tất cả sản phẩm
                    </Link>
                  </div>
                  <div className="mega-menu-cols">
                    {categoryTree.map((cat) => (
                      <div key={cat.id.toString()} className="mega-menu-col">
                        <Link
                          href={`/shop?category=${cat.slug}`}
                          className="mega-menu-col__title"
                        >
                          {cat.name}
                        </Link>
                        {cat.children.length ? (
                          <ul className="mega-menu-col__list">
                            {cat.children.map((ch) => (
                              <li key={ch.id.toString()}>
                                <Link href={`/shop?category=${ch.slug}`}>{ch.name}</Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {restNav.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Right: Search, Account, Wishlist, Cart */}
            <div className="header-icons flex items-center justify-end gap-3">
              <HeaderIcons
                cartCount={counts.cartCount}
                wishlistCount={counts.wishlistCount}
                userLoggedIn={Boolean(user)}
                cartItems={cart?.items ?? []}
                cartSubTotal={cart?.subTotal ?? 0n}
              />
            </div>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer className="footer-shell">
        <div className="container-shell px-4 md:px-0">
          <div className="footer-inner">
            <div className="footer-grid">
              <div>
                <div className="mb-4 hidden lg:block">
                  <Logo compact />
                </div>
                <h4 className="footer-heading">Nhận ưu đãi độc quyền</h4>
                <p className="footer-newsletter__lead">
                  Đăng ký để nhận ưu đãi, tin tức sản phẩm và lời khuyên làm đẹp từ Lumi Beauty.
                </p>
                <FooterNewsletter />
                <SocialFollow />
              </div>

              <div>
                <h4 className="footer-heading">Danh mục</h4>
                <div className="footer-links">
                  <Link href="/shop?category=skincare">Chăm Sóc Da Mặt</Link>
                  <Link href="/shop?category=makeup">Trang Điểm</Link>
                  <Link href="/shop?category=hair-care">Chăm Sóc Tóc</Link>
                  <Link href="/shop?category=fragrance">Nước Hoa</Link>
                  <Link href="/shop?category=lipstick">Son Môi</Link>
                  <Link href="/shop?category=sunscreen">Kem Chống Nắng</Link>
                </div>
              </div>

              <div>
                <h4 className="footer-heading">Lumi Beauty</h4>
                <div className="footer-links">
                  <Link href="/about">Câu chuyện thương hiệu</Link>
                  <Link href="/shop">Ưu đãi &amp; membership</Link>
                  <Link href="/stories">Blog Làm Đẹp</Link>
                  <Link href="/search">Tìm kiếm</Link>
                  <Link href="/wishlist">Yêu Thích</Link>
                </div>
              </div>

              <div>
                <h4 className="footer-heading">Hỗ trợ</h4>
                <div className="footer-links">
                  <Link href="/contact">Câu hỏi thường gặp</Link>
                  <Link href="/contact">Vận chuyển</Link>
                  <Link href="/contact">Đổi trả</Link>
                  <Link href="/contact">Hướng dẫn chọn sản phẩm</Link>
                  <Link href="/contact">Tư vấn làm đẹp</Link>
                </div>
              </div>
            </div>

            <div className="footer-bottom">
              <p className="footer-copyright">
                © {copyrightYear} Lumi Beauty. Tỏa sáng mỗi ngày.
              </p>
              <div className="footer-links footer-links--inline">
                <Link href="/contact">Chính sách bảo mật</Link>
                <Link href="/contact">Điều khoản sử dụng</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
      <ChatBox />
    </div>
  );
}
