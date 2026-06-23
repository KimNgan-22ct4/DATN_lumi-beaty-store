import { prisma } from "../lib/prisma";

async function main() {
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: "Centella", mode: "insensitive" } },
        { name: { contains: "Klairs", mode: "insensitive" } },
        { name: { contains: "Pepti", mode: "insensitive" } },
        { name: { contains: "Cocoon", mode: "insensitive" } },
        { name: { contains: "CNP", mode: "insensitive" } }
      ]
    },
    select: {
      id: true,
      name: true,
      slug: true,
      priceMin: true,
      compareAtPriceMin: true,
      stockStatus: true,
      status: true,
      images: { select: { path: true } },
      primaryCategory: { select: { name: true, slug: true } }
    }
  });

  console.log("Found products in database:", products.length);
  products.forEach(p => {
    const imgUrl = p.images[0]?.path || "no-image";
    console.log(`- [${p.id}] ${p.name}`);
    console.log(`  Slug: ${p.slug}`);
    console.log(`  Price: ${p.priceMin} (Compare: ${p.compareAtPriceMin})`);
    console.log(`  Category: ${p.primaryCategory?.name} (${p.primaryCategory?.slug})`);
    console.log(`  Image: ${imgUrl}`);
    console.log(`  Status: ${p.status} | Stock: ${p.stockStatus}`);
    console.log("----------------------------------------");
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
