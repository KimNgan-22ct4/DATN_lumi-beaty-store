import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminCustomerForm } from "@/components/admin/admin-customer-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await prisma.user.findUnique({
    where: { id: BigInt(id) },
    select: { name: true },
  });
  return { title: customer ? `Sửa khách hàng: ${customer.name} — Admin` : "Sửa khách hàng — Admin" };
}

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await prisma.user.findUnique({
    where: { id: BigInt(id) },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
    },
  });

  if (!customer) notFound();

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Quản lý phân quyền</span>
        <h1 className="section-title">Sửa khách hàng</h1>
        <Link className="btn-ghost" href="/admin/customers">Quay lại danh sách</Link>
      </section>

      <AdminCustomerForm customer={customer} />
    </div>
  );
}
