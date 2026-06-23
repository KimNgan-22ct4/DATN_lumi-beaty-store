import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminProductForm } from "@/components/admin/admin-product-form";
import { AdminVariantManager } from "@/components/admin/admin-variant-manager";

type Category = { id: bigint; name: string; parentId: bigint | null };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id: BigInt(id) },
    select: { name: true },
  });
  return { title: product ? `Sửa: ${product.name} — Lumi Admin` : "Sửa sản phẩm — Lumi Admin" };
}

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productId = BigInt(id);

  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId },
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { id: "asc" } },
        categoryRelations: { select: { categoryId: true } },
      },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, parentId: true },
    }),
  ]);

  if (!product) notFound();

  const selectedCategoryId = product.categoryRelations[0]?.categoryId.toString() ?? "";

  // Parse meta JSON for colors/sizes
  const meta = (product.meta ?? {}) as Record<string, unknown>;
  const colors = Array.isArray(meta.colors) ? (meta.colors as string[]) : [];
  const sizes = Array.isArray(meta.sizes) ? (meta.sizes as string[]) : [];
  const brand = typeof meta.brand === "string" ? meta.brand : "";

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Danh mục</span>
        <h1 className="section-title">Sửa sản phẩm</h1>
      </section>

      <AdminProductForm
        product={product as unknown as Parameters<typeof AdminProductForm>[0]["product"]}
        categories={categories as unknown as Category[]}
        selectedCategoryId={selectedCategoryId}
        colors={colors}
        sizes={sizes}
        brand={brand}
      />

      <div className="panel p-6">
        <AdminVariantManager
          productId={product.id}
          variants={product.variants as any}
        />
      </div>
    </div>
  );
}
