import { prisma } from "../lib/prisma";

async function main() {
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: "cushion", mode: "insensitive" } },
        { name: { contains: "phấn nước", mode: "insensitive" } },
        { name: { contains: "phan nuoc", mode: "insensitive" } },
        { name: { contains: "kem nền", mode: "insensitive" } },
        { name: { contains: "kem nen", mode: "insensitive" } },
        { name: { contains: "foundation", mode: "insensitive" } }
      ]
    },
    select: { id: true, name: true, slug: true, primaryCategory: { select: { name: true, slug: true } }, meta: true }
  });

  console.log("Cushion/Foundation products in database:", products.length);
  products.forEach(p => {
    const brand = (p.meta as any)?.brand || "unknown";
    console.log(`- [${p.id}] ${p.name} (brand: ${brand}, cat: ${p.primaryCategory?.slug})`);
  });
}

main()
  .catch(err => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
