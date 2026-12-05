import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error("Thiếu DATABASE_URL: đặt chuỗi kết nối PostgreSQL trong backend/.env (xem frontend/env.example)");

const IMAGES_BY_CATEGORY: Record<string, string[]> = {
  cleanser: [
    "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&q=90&w=1200",
  ],
  makeup: [
    "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1515688594390-b649af70d282?auto=format&fit=crop&q=90&w=1200",
  ],
  serum: [
    "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1556229010-aa3f7ff66b24?auto=format&fit=crop&q=90&w=1200",
  ],
  moisturizer: [
    "https://images.unsplash.com/photo-1601612620023-979954a4d4d6?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&q=90&w=1200",
  ],
  sunscreen: [
    "https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&q=90&w=1200",
  ],
  lipstick: [
    "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1625093742435-6fa192b6fb10?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1527799820374-dcf8d9d4a3ef?auto=format&fit=crop&q=90&w=1200",
  ],
  hair: [
    "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&q=90&w=1200",
  ],
  natural: [
    "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?auto=format&fit=crop&q=90&w=1200",
    "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&q=90&w=1200",
  ]
};

const BANNER_IMAGES = {
  hero1: "/images/home-hero-google-choice.jpg",
  hero2: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=1600&auto=format&fit=crop",
  hero3: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?q=80&w=1600&auto=format&fit=crop",
  promo1: "https://images.unsplash.com/photo-1617897903246-719242758050?q=80&w=1600&auto=format&fit=crop"
};

async function main() {
  console.log(`🔌 Connecting to Postgres at ${dbUrl}...`);
  const pool = new pg.Pool({ connectionString: dbUrl });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  console.log("🎨 Updating Banners with high-quality, watermark-free images...");
  const banners = await prisma.banner.findMany();
  for (const banner of banners) {
    let newImg = banner.image;
    if (banner.title.includes("Da sáng khỏe")) {
      newImg = BANNER_IMAGES.hero1;
    } else if (banner.title.includes("Trang điểm")) {
      newImg = BANNER_IMAGES.hero2;
    } else if (banner.title.includes("Cocoon")) {
      newImg = BANNER_IMAGES.hero3;
    } else if (banner.location === "promo") {
      newImg = BANNER_IMAGES.promo1;
    }

    await prisma.banner.update({
      where: { id: banner.id },
      data: { image: newImg }
    });
    console.log(`   Updated Banner: "${banner.title}"`);
  }

  console.log("\n📦 Updating Product images...");
  const products = await prisma.product.findMany({
    include: {
      images: true,
      primaryCategory: true
    }
  });

  let count = 0;
  for (const product of products) {
    const catSlug = product.primaryCategory?.slug || "";
    const nameLower = product.name.toLowerCase();
    const slugLower = product.slug.toLowerCase();
    let key = "natural";

    if (nameLower.includes("son") || nameLower.includes("lipstick") || nameLower.includes("lip") || nameLower.includes("tint") || slugLower.includes("son") || slugLower.includes("lipstick")) {
      key = "lipstick";
    }
    else if (nameLower.includes("serum") || nameLower.includes("tinh chất") || nameLower.includes("essence") || nameLower.includes("ampoule") || slugLower.includes("serum") || slugLower.includes("tinh-chat")) {
      key = "serum";
    }
    else if (nameLower.includes("rửa mặt") || nameLower.includes("tẩy trang") || nameLower.includes("cleanser") || nameLower.includes("remover") || nameLower.includes("tẩy trang") || slugLower.includes("cleanser") || slugLower.includes("tay-trang")) {
      key = "cleanser";
    }
    else if (nameLower.includes("chống nắng") || nameLower.includes("sunscreen") || nameLower.includes("sunblock") || nameLower.includes("spf") || slugLower.includes("chong-nang") || slugLower.includes("sunscreen")) {
      key = "sunscreen";
    }
    else if (nameLower.includes("kem dưỡng") || nameLower.includes("dưỡng ẩm") || nameLower.includes("cream") || nameLower.includes("moisturizer") || nameLower.includes("mặt nạ") || nameLower.includes("mask") || slugLower.includes("kem-duong") || slugLower.includes("mask")) {
      key = "moisturizer";
    }
    else if (nameLower.includes("dầu gội") || nameLower.includes("dầu xả") || nameLower.includes("shampoo") || nameLower.includes("tóc") || nameLower.includes("tắm") || nameLower.includes("khử mùi") || nameLower.includes("lăn") || nameLower.includes("sap") || nameLower.includes("xit") || slugLower.includes("hair") || slugLower.includes("body") || slugLower.includes("khu-mui")) {
      key = "hair";
    }
    else if (nameLower.includes("cushion") || nameLower.includes("nền") || nameLower.includes("foundation") || nameLower.includes("má hồng") || nameLower.includes("blush") || nameLower.includes("mắt") || nameLower.includes("eyeliner") || nameLower.includes("eyebrow") || nameLower.includes("mascara") || nameLower.includes("mi") || nameLower.includes("mày") || slugLower.includes("makeup") || slugLower.includes("cushion") || slugLower.includes("foundation") || slugLower.includes("mascara") || slugLower.includes("eyeliner")) {
      key = "makeup";
    }
    else if (catSlug.includes("cleanser") || catSlug.includes("makeup-remover")) {
      key = "cleanser";
    } else if (catSlug.includes("serum") || catSlug.includes("essence") || catSlug.includes("toner")) {
      key = "serum";
    } else if (catSlug.includes("moisturizer") || catSlug.includes("mask")) {
      key = "moisturizer";
    } else if (catSlug.includes("sunscreen")) {
      key = "sunscreen";
    } else if (catSlug.includes("lipstick") || catSlug.includes("son")) {
      key = "lipstick";
    } else if (catSlug.includes("hair") || catSlug.includes("body") || catSlug.includes("fragrance")) {
      key = "hair";
    } else if (catSlug.includes("makeup") || catSlug.includes("base") || catSlug.includes("cushion") || catSlug.includes("color")) {
      key = "makeup";
    }

    const unsplashList = IMAGES_BY_CATEGORY[key] || IMAGES_BY_CATEGORY.natural!;

    const prodImages = product.images;
    if (prodImages.length > 0) {
      for (let i = 0; i < prodImages.length; i++) {
        const index = (Number(product.id) + i) % unsplashList.length;
        const newPath = unsplashList[index]!;

        await prisma.productImage.update({
          where: { id: prodImages[i]!.id },
          data: {
            path: newPath,
            disk: "external"
          }
        });
      }
      count++;
    }
  }

  console.log(`✅ Success: Updated images for ${count} products!`);
  await prisma.$disconnect();
  await pool.end();
}

main().catch((err) => {
  console.error("❌ Error running script:", err);
  process.exit(1);
});
