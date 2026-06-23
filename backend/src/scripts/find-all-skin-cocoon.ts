import { prisma } from "../lib/prisma";

async function main() {
  const skin1004Products = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: "Skin1004", mode: "insensitive" } },
        { slug: { contains: "skin1004", mode: "insensitive" } }
      ]
    },
    select: {
      id: true,
      name: true,
      slug: true,
      priceMin: true,
      primaryCategory: { select: { name: true, slug: true } }
    }
  });

  const cocoonProducts = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: "Cocoon", mode: "insensitive" } },
        { slug: { contains: "cocoon", mode: "insensitive" } }
      ]
    },
    select: {
      id: true,
      name: true,
      slug: true,
      priceMin: true,
      primaryCategory: { select: { name: true, slug: true } }
    }
  });

  console.log("=== SKIN1004 PRODUCTS ===");
  skin1004Products.forEach(p => {
    console.log(`- [${p.id}] ${p.name} | Slug: ${p.slug} | Cat: ${p.primaryCategory?.slug} | Price: ${p.priceMin}`);
  });

  console.log("\n=== COCOON PRODUCTS ===");
  cocoonProducts.forEach(p => {
    console.log(`- [${p.id}] ${p.name} | Slug: ${p.slug} | Cat: ${p.primaryCategory?.slug} | Price: ${p.priceMin}`);
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
