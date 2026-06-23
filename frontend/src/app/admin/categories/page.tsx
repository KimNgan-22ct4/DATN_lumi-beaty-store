import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AdminCategoryListClient } from "@/components/admin/admin-category-list-client";

export const metadata = { title: "Danh mục — Admin | Lumi Beauty" };
export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="grid gap-6">
      <section className="flex items-end justify-between gap-4">
        <div>
          <span className="marketing-text">Catalog</span>
          <h1 className="section-title">Danh mục</h1>
        </div>
        <Link href="/admin/categories/new" className="btn-primary">
          + Danh mục mới
        </Link>
      </section>

      <AdminCategoryListClient initialCategories={categories as any} />
    </div>
  );
}
