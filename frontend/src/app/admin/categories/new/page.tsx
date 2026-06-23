import { prisma } from "@/lib/prisma";
import { AdminCategoryForm } from "@/components/admin/admin-category-form";

type Category = { id: bigint; name: string; slug: string; description: string | null; parentId: bigint | null; sortOrder: number; isActive: boolean };

export default async function NewCategoryPage() {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Danh muc</span>
        <h1 className="section-title">Tạo danh mục mới</h1>
      </section>

      <AdminCategoryForm categories={categories as unknown as Category[]} />
    </div>
  );
}

