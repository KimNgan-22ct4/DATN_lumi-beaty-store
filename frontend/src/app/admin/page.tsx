import Link from "next/link";
import { getAdminDashboardData } from "@/lib/store";
import { formatCompactDate, formatCurrency } from "@/lib/utils";

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();

  return (
    <div className="grid gap-6">
      <section className="panel grid gap-3 p-6 md:p-8">
        <span className="marketing-text">Lumi Beauty Admin</span>
        <h1 className="section-title">Bảng điều khiển</h1>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Sản phẩm", data.productCount],
          ["Đơn hàng", data.orderCount],
          ["Khách hàng", data.customerCount],
          ["Danh mục", data.categoryCount],
        ].map(([label, value]) => (
          <article key={label} className="panel grid gap-2 p-5">
            <span className="marketing-text">{label}</span>
            <div className="text-4xl font-black tracking-[-0.06em]">{String(value)}</div>
          </article>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="text-xl font-black uppercase tracking-[-0.04em]">
              Sản phẩm mới nhất
            </h2>
            <Link href="/admin/products" className="btn-secondary">
              Mở danh sách
            </Link>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Danh mục</th>
                <th>Giá</th>
              </tr>
            </thead>
            <tbody>
              {data.recentProducts.map((product) => (
                <tr key={product.id.toString()}>
                  <td>{product.name}</td>
                  <td>{product.primaryCategory?.name ?? "-"}</td>
                  <td>{formatCurrency(product.priceMin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>

        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="text-xl font-black uppercase tracking-[-0.04em]">
              Đơn hàng mới nhất
            </h2>
            <Link href="/admin/orders" className="btn-secondary">
              Mở danh sách
            </Link>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày</th>
                <th>Trạng thái</th>
                <th>Tổng</th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.map((order) => (
                <tr key={order.id.toString()}>
                  <td>{order.orderNumber}</td>
                  <td>{formatCompactDate(order.placedAt)}</td>
                  <td>{order.status}</td>
                  <td>{formatCurrency(order.grandTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </section>
    </div>
  );
}
