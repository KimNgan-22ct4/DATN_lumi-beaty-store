import Link from "next/link";
import { Pencil, Search, Trash2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatCompactDate } from "@/lib/utils";
import { deleteCustomerAction } from "@/app/actions/admin-customers";

export const metadata = { title: "Khách hàng - Admin | Lumi Beauty" };

function firstStr(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function roleLabel(role: string) {
  return role === "admin" ? "Admin" : "Khách hàng";
}

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; deleted?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const q = firstStr(sp.q)?.trim() ?? "";

  const users = await prisma.user.findMany({
    where: {
      OR: q
        ? [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { id: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { orders: true } },
    },
  });

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Quản lý phân quyền</span>
        <h1 className="section-title">Khách hàng</h1>
      </section>

      {sp.deleted ? (
        <div className="admin-alert admin-alert--success">Đã xóa khách hàng.</div>
      ) : null}
      {sp.error ? (
        <div className="admin-alert admin-alert--error">Không thể xóa khách hàng. Vui lòng thử lại.</div>
      ) : null}

      <form className="admin-list-filters admin-customers-filters" action="/admin/customers">
        <div className="admin-list-filters__search">
          <Search size={16} />
          <input
            className="form-input"
            name="q"
            defaultValue={q}
            placeholder="Tìm theo tên, email hoặc số điện thoại"
          />
        </div>
        <button className="btn-secondary" type="submit">Tìm kiếm</button>
        {q ? <Link className="btn-ghost" href="/admin/customers">Xóa lọc</Link> : null}
        <span className="admin-list-count">{users.length} tài khoản</span>
      </form>

      <div className="panel overflow-hidden">
        <table className="admin-table admin-customer-table">
          <thead>
            <tr>
              <th>Tên</th>
              <th>Email</th>
              <th>Điện thoại</th>
              <th>Vai trò</th>
              <th>Đơn hàng</th>
              <th>Trạng thái</th>
              <th>Tạo lúc</th>
              <th className="admin-actions-heading">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id.toString()}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{user.phone || "-"}</td>
                <td>{roleLabel(user.role)}</td>
                <td>{user._count.orders}</td>
                <td>
                  <span className={`badge ${user.isActive ? "badge--green" : "badge--gray"}`}>
                    {user.isActive ? "Hoạt động" : "Đã khóa"}
                  </span>
                </td>
                <td>{formatCompactDate(user.createdAt ?? user.updatedAt) || "-"}</td>
                <td className="admin-row-actions admin-customer-actions">
                  <Link className="admin-action-btn admin-action-btn--edit" href={`/admin/customers/${user.id}`}>
                    <Pencil size={13} /> <span>Sửa</span>
                  </Link>
                  {user.role !== "admin" ? (
                    <form action={deleteCustomerAction}>
                      <input type="hidden" name="customerId" value={user.id.toString()} />
                      <button className="admin-action-btn admin-action-btn--delete" type="submit">
                        <Trash2 size={13} /> <span>Xóa</span>
                      </button>
                    </form>
                  ) : (
                    <button
                      className="admin-action-btn admin-action-btn--delete"
                      type="button"
                      disabled
                      title="Không thể xóa tài khoản quản trị"
                    >
                      <Trash2 size={13} /> <span>Xóa</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!users.length ? (
              <tr>
                <td colSpan={8} className="admin-empty-cell">Không tìm thấy khách hàng phù hợp.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
