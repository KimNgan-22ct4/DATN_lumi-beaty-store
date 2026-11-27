import Link from "next/link";
import { LayoutDashboard, Package, ShoppingCart, Users, Settings, LogOut, Tag, Star, Layout, TrendingUp, MessagesSquare, Images, Mail, ScanFace } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/layout/logo";
import { requireAdmin } from "@/lib/auth";

const adminLinks = [
  { href: "/admin", label: "Bảng điều khiển", icon: LayoutDashboard },
  { href: "/admin/products", label: "Sản phẩm", icon: Package },
  { href: "/admin/categories", label: "Danh mục", icon: Package },
  { href: "/admin/media", label: "Kho ảnh", icon: Images },
  { href: "/admin/orders", label: "Đơn hàng", icon: ShoppingCart },
  { href: "/admin/customers", label: "Khách hàng", icon: Users },
  { href: "/admin/coupons", label: "Mã giảm giá", icon: Tag },
  { href: "/admin/banners", label: "Banners", icon: Layout },
  { href: "/admin/reviews", label: "Đánh giá", icon: Star },
  { href: "/admin/skin-analyses", label: "Phân tích da", icon: ScanFace },
  { href: "/admin/chats", label: "Lịch sử chat", icon: MessagesSquare },
  { href: "/admin/contacts", label: "Liên hệ", icon: Mail },
  { href: "/admin/reports", label: "Báo cáo", icon: TrendingUp },
];
export async function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();

  return (
    <div className="admin-shell">
      <div className="admin-layout">
        {/* Sidebar */}
        <aside className="admin-sidebar">
          <div className="admin-sidebar-inner">
            <div className="admin-logo">
              <Link href="/" className="admin-logo-link admin-logo-link--beauty">
                <Logo compact href={null} />
                <span className="admin-logo-sub">Admin</span>
              </Link>
            </div>

            <div className="admin-user">
              <div className="admin-user-avatar">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="admin-user-info">
                <p className="admin-user-name">{user.name}</p>
                <p className="admin-user-email">{user.email}</p>
              </div>
            </div>

            <nav className="admin-nav">
              <p className="admin-nav-heading">Quản lý</p>
              {adminLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} className="admin-nav-item">
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="admin-sidebar-bottom">
              <Link href="/admin/settings" className="admin-nav-item">
                <Settings size={18} />
                <span>Cài đặt</span>
              </Link>
              <form action={logoutAction} className="admin-logout-form">
                <button type="submit" className="admin-logout-btn">
                  <LogOut size={18} />
                  <span>Đăng xuất</span>
                </button>
              </form>
              <Link href="/" className="admin-view-store">
                Xem storefront
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="admin-main">
          {children}
        </div>
      </div>
    </div>
  );
}
