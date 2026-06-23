import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AdminProductListClient } from "@/components/admin/admin-product-list-client";


export const metadata = { title: "Sản phẩm — Admin | Lumi Beauty" };
export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        primaryCategory: true,
        variants: { select: { id: true, stockQuantity: true } },
      },
      orderBy: { id: "desc" },
      take: 1000,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, parentId: true },
    }),
  ]);

  return (
    <div className="grid gap-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <span className="marketing-text">Danh mục</span>
          <h1 className="section-title">Sản phẩm</h1>
        </div>
        <div className="flex gap-3">
          <Link href="/shop" className="btn-secondary">
            Xem cửa hàng
          </Link>
          <Link href="/admin/products/new" className="btn-primary">
            + Sản phẩm mới
          </Link>
        </div>
      </section>

      <AdminProductListClient
        initialProducts={products as unknown as Parameters<typeof AdminProductListClient>[0]["initialProducts"]}
        totalCount={products.length}
        categories={categories as unknown as Parameters<typeof AdminProductListClient>[0]["categories"]}
      />
    </div>
  );
}
