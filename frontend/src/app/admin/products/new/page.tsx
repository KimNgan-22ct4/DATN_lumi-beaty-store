import { prisma } from "@/lib/prisma";
import { AdminProductForm } from "@/components/admin/admin-product-form";

export const metadata = { title: "Tạo sản phẩm — Lumi Admin" };

export default async function NewProductPage() {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parentId: true },
  });

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Danh muc</span>
        <h1 className="section-title">Tạo sản phẩm mới</h1>
      </section>

      <AdminProductForm categories={categories} colors={[]} sizes={[]} />
    </div>
  );
}

