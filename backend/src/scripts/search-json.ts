import fs from "node:fs";
import path from "node:path";

async function main() {
  const jsonPath = path.resolve(__dirname, "../../prisma/beauty-products.generated.json");
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as { products: any[] };

  console.log("Total products in JSON:", data.products.length);

  const skin1004 = data.products.filter((p: any) => 
    p.name.toLowerCase().includes("skin1004") || 
    (p.brand && p.brand.toLowerCase().includes("skin1004"))
  );

  const cocoon = data.products.filter((p: any) => 
    p.name.toLowerCase().includes("cocoon") || 
    (p.brand && p.brand.toLowerCase().includes("cocoon"))
  );

  console.log("\n=== Skin1004 in JSON ===");
  skin1004.forEach((p: any) => {
    console.log(`- Name: ${p.name} | Slug: ${p.slug} | Brand: ${p.brand} | Cat: ${p.categorySlug}`);
  });

  console.log("\n=== Cocoon in JSON ===");
  cocoon.forEach((p: any) => {
    console.log(`- Name: ${p.name} | Slug: ${p.slug} | Brand: ${p.brand} | Cat: ${p.categorySlug}`);
  });
}

main().catch(console.error);
