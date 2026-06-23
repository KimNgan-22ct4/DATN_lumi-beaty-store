import fs from "node:fs";
import path from "node:path";

async function main() {
  const jsonPath = path.resolve(__dirname, "../../prisma/beauty-products.generated.json");
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as { products: any[] };

  const target = data.products.find((p: any) => 
    p.slug === "nuoc-hoa-hong-skin1004-phuc-hoi-va-tai-tao-da-210ml"
  );

  console.log("=== Target Product in JSON ===");
  console.log(JSON.stringify(target, null, 2));
}

main().catch(console.error);
