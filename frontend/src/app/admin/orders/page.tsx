import { prisma } from "@/lib/prisma";
import { AdminOrderTable } from "@/components/admin/admin-order-table";


export const metadata = { title: "Đơn hàng — Admin | Lumi Beauty" };
export default async function AdminOrdersPage() {
  const orders = await prisma.order.findMany({
    orderBy: { placedAt: "desc" },
    take: 50,
    select: {
      id: true,
      orderNumber: true,
      customerEmail: true,
      customerPhone: true,
      status: true,
      paymentStatus: true,
      fulfillmentStatus: true,
      grandTotal: true,
      placedAt: true,
      createdAt: true,
    },
  });

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Thương mại</span>
        <h1 className="section-title">Đơn hàng</h1>
      </section>

      <AdminOrderTable orders={orders} />
    </div>
  );
}
