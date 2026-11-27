import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(path.resolve(__dirname, ".."));

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error("Thiếu DATABASE_URL: đặt chuỗi kết nối PostgreSQL trong backend/.env (xem frontend/env.example)");

const adapter = new PrismaPg(dbUrl);
const prisma = new PrismaClient({ adapter });

type SourceProduct = {
  name: string;
  slug: string;
  brand: string;
  categorySlug: string;
  price: number;
  compareAtPrice: number;
  image: string;
  sourceUrl: string;
  volume: string;
  skinType: string;
  origin: string;
  ingredients: string;
  benefits: string;
  howToUse: string;
  segment: string;
};

const fallbackText = {
  skin: "Mọi loại da",
  hair: "Mọi loại tóc",
  ingredients: "Thông tin thành phần được đối chiếu từ nguồn sản phẩm chính hãng.",
  benefits: "Sản phẩm mỹ phẩm chính hãng, phù hợp cho routine làm đẹp hằng ngày.",
  howToUse: "Sử dụng theo hướng dẫn trên bao bì sản phẩm.",
};

function plain(value = "") {
  return String(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function looksContaminated(value = "") {
  return (
    value.length > 520 ||
    /tailwind|purgecss|box-sizing|font-family|rgba\(|@media|\.container|data-v-|cursor|placeholder|hasaki\.vn|\|/i.test(value)
  );
}

function safeField(value: string, fallback: string, maxLength: number) {
  const cleaned = plain(value);
  if (!cleaned || looksContaminated(cleaned)) return fallback;
  return cleaned.slice(0, maxLength);
}

function sanitizeProducts(products: SourceProduct[]) {
  return products.map((product) => {
    const isHair = isBodyHair(product) || product.categorySlug === "hair-care";
    const skinFallback = isHair ? fallbackText.hair : fallbackText.skin;
    return {
      ...product,
      name: safeField(product.name, "Sản phẩm Lumi Beauty", 160),
      brand: safeField(product.brand, "Lumi Beauty", 80),
      volume: safeField(product.volume, "Theo dung tích nhà sản xuất", 80),
      skinType: safeField(product.skinType, skinFallback, 140),
      origin: safeField(product.origin, "Thông tin từ nhà phân phối chính hãng", 100),
      ingredients: safeField(product.ingredients, fallbackText.ingredients, 420),
      benefits: safeField(product.benefits, fallbackText.benefits, 700),
      howToUse: safeField(product.howToUse, fallbackText.howToUse, 320),
      segment: safeField(product.segment, "Trung cấp", 40),
    };
  });
}

const parentCategories = [
  { name: "Chăm sóc da mặt", slug: "skincare", description: "Routine dưỡng da hằng ngày cho nhiều loại da." },
  { name: "Trang điểm", slug: "makeup", description: "Các sản phẩm trang điểm chuyên nghiệp, đa dạng tông màu." },
  { name: "Chăm sóc tóc", slug: "hair-care", description: "Các sản phẩm chăm sóc tóc hư tổn, phục hồi, bóng mượt." },
  { name: "Nước hoa", slug: "fragrance", description: "Nước hoa cao cấp, body mist thơm mát suốt ngày dài." },
];

const childCategories = [
  // Chăm sóc da mặt
  { parent: "skincare", name: "Sữa rửa mặt", slug: "cleanser" },
  { parent: "skincare", name: "Toner/Nước hoa hồng", slug: "toner" },
  { parent: "skincare", name: "Serum", slug: "serum" },
  { parent: "skincare", name: "Kem dưỡng", slug: "moisturizer" },
  { parent: "skincare", name: "Mặt nạ", slug: "mask" },
  { parent: "skincare", name: "Kem chống nắng", slug: "sunscreen" },
  { parent: "skincare", name: "Nước tẩy trang", slug: "makeup-remover-liquid" },
  { parent: "skincare", name: "Sáp tẩy trang", slug: "makeup-remover-balm" },
  { parent: "skincare", name: "Dầu tẩy trang", slug: "makeup-remover-oil" },
  { parent: "skincare", name: "Bông tẩy trang", slug: "cotton-pad" },
  { parent: "skincare", name: "Tẩy tế bào chết", slug: "exfoliator" },
  { parent: "skincare", name: "Xịt khoáng", slug: "facial-mist" },

  // Trang điểm
  { parent: "makeup", name: "Kem nền", slug: "foundation" },
  { parent: "makeup", name: "Cushion", slug: "cushion" },
  { parent: "makeup", name: "Phấn phủ", slug: "powder" },
  { parent: "makeup", name: "Kem che khuyết điểm", slug: "concealer" },
  { parent: "makeup", name: "Triệt sắc", slug: "color-corrector" },
  { parent: "makeup", name: "Phấn má hồng", slug: "blush" },
  { parent: "makeup", name: "Tạo khối", slug: "contour" },
  { parent: "makeup", name: "Highlighter", slug: "highlighter" },
  { parent: "makeup", name: "Son môi", slug: "lipstick" },
  { parent: "makeup", name: "Phấn mắt", slug: "eyeshadow" },
  { parent: "makeup", name: "Mascara", slug: "mascara" },
  { parent: "makeup", name: "Kẻ mày", slug: "eyebrow" },
  { parent: "makeup", name: "Kẻ mắt", slug: "eyeliner" },
  { parent: "makeup", name: "Kem lót", slug: "primer" },
  { parent: "makeup", name: "Xịt cố định lớp trang điểm", slug: "setting-spray" },

  // Chăm sóc tóc
  { parent: "hair-care", name: "Dầu gội", slug: "shampoo" },
  { parent: "hair-care", name: "Dầu xả", slug: "conditioner" },
  { parent: "hair-care", name: "Serum dưỡng tóc", slug: "hair-serum" },
  { parent: "hair-care", name: "Mặt nạ tóc", slug: "hair-mask" },

  // Nước hoa
  { parent: "fragrance", name: "Nước hoa nữ", slug: "perfume-women" },
  { parent: "fragrance", name: "Nước hoa nam", slug: "perfume-men" },
  { parent: "fragrance", name: "Body mist", slug: "body-mist" },
];

function isBodyHair(product: { name: string; brand: string }) {
  return /dưỡng thể|khử mùi|lăn khử|xịt khử|sáp khử|dầu gội|dầu xả|tóc|body|hair/i.test(product.name);
}

function classifyProductByName(name: string, originalBrand: string, originalCategorySlug: string) {
  const nameLower = name.toLowerCase();
  
  // 1. Clean brand
  let brand = originalBrand;
  if (brand === "Lumi Beauty" || !brand) {
    if (nameLower.includes("some by mi")) brand = "Some By Mi";
    else if (nameLower.includes("maybelline")) brand = "Maybelline";
    else if (nameLower.includes("bioderma")) brand = "Bioderma";
    else if (nameLower.includes("simple")) brand = "Simple";
    else if (nameLower.includes("la roche-posay") || nameLower.includes("la roche posay")) brand = "La Roche-Posay";
    else if (nameLower.includes("vichy")) brand = "Vichy";
    else if (nameLower.includes("3ce")) brand = "3CE";
    else if (nameLower.includes("laneige")) brand = "Laneige";
    else if (nameLower.includes("skin1004")) brand = "Skin1004";
    else if (nameLower.includes("innisfree")) brand = "Innisfree";
    else if (nameLower.includes("hada labo")) brand = "Hada Labo";
    else if (nameLower.includes("garnier")) brand = "Garnier";
    else if (nameLower.includes("cocoon")) brand = "Cocoon";
    else if (nameLower.includes("silkygirl")) brand = "Silkygirl";
    else if (nameLower.includes("judydoll")) brand = "Judydoll";
    else if (nameLower.includes("romand")) brand = "Romand";
    else if (nameLower.includes("neutrogena")) brand = "Neutrogena";
    else if (nameLower.includes("goodndoc")) brand = "GoodnDoc";
    else if (nameLower.includes("the ordinary")) brand = "The Ordinary";
    else if (nameLower.includes("avene")) brand = "Avene";
    else if (nameLower.includes("klairs")) brand = "Klairs";
    else if (nameLower.includes("real techniques")) brand = "Real Techniques";
    else if (nameLower.includes("silcot")) brand = "Silcot";
    else if (nameLower.includes("ipek")) brand = "Ipek";
    else if (nameLower.includes("mistine")) brand = "Mistine";
    else if (nameLower.includes("tfit")) brand = "TFIT";
    else if (nameLower.includes("nars") || nameLower.includes("naps")) brand = "NARS";
    else if (nameLower.includes("peripera")) brand = "Peripera";
    else if (nameLower.includes("clio")) brand = "Clio";
    else if (nameLower.includes("focallure")) brand = "Focallure";
    else if (nameLower.includes("colorkey")) brand = "Colorkey";
    else if (nameLower.includes("bbia")) brand = "BBIA";
    else if (nameLower.includes("perfect diary")) brand = "Perfect Diary";
    else if (nameLower.includes("florasis") || nameLower.includes("hoa tây tử")) brand = "Florasis";
    else if (nameLower.includes("dr.pepti") || nameLower.includes("dr pepti")) brand = "Dr.Pepti";
    else if (nameLower.includes("cnp laboratory") || nameLower.includes("cnp")) brand = "CNP Laboratory";
  }

  // Enforce correct brand name formatting
  if (brand.toLowerCase() === "cerave") brand = "CeraVe";
  if (brand.toLowerCase() === "torriden") brand = "Torriden";

  // 2. Classify child category slug
  let childSlug = "serum"; // default fallback for skincare

  if (originalCategorySlug === "hair-care" || nameLower.includes("dầu gội") || nameLower.includes("shampoo")) {
    if (nameLower.includes("dầu xả") || nameLower.includes("conditioner")) {
      childSlug = "conditioner";
    } else if (nameLower.includes("dầu gội") || nameLower.includes("shampoo")) {
      childSlug = "shampoo";
    } else if (nameLower.includes("mặt nạ tóc") || nameLower.includes("hair mask") || nameLower.includes("ủ tóc")) {
      childSlug = "hair-mask";
    } else {
      childSlug = "hair-serum";
    }
  } else if (nameLower.includes("body mist") || nameLower.includes("bodymist") || nameLower.includes("xịt thơm toàn thân")) {
    childSlug = "body-mist";
  } else if (nameLower.includes("nước hoa nam") || nameLower.includes("perfume men") || nameLower.includes("sauvage")) {
    childSlug = "perfume-men";
  } else if (nameLower.includes("nước hoa nữ") || nameLower.includes("perfume women") || (nameLower.includes("nước hoa") && !nameLower.includes("nước hoa hồng")) || nameLower.includes("perfume") || nameLower.includes("co-co mademoiselle")) {
    childSlug = "perfume-women";
  } else if (nameLower.includes("xịt khoáng") || nameLower.includes("facial mist") || nameLower.includes("mineral spray") || nameLower.includes("xịt dưỡng")) {
    childSlug = "facial-mist";
  } else if (nameLower.includes("tẩy tế bào chết") || nameLower.includes("tẩy da chết") || nameLower.includes("tẩy tbc") || nameLower.includes("exfoliat") || nameLower.includes("scrub") || nameLower.includes("peeling")) {
    childSlug = "exfoliator";
  } else if (nameLower.includes("sữa rửa mặt") || nameLower.includes("rửa mặt") || nameLower.includes("cleanser") || nameLower.includes("facial wash") || nameLower.includes("cleansing foam")) {
    childSlug = "cleanser";
  } else if (nameLower.includes("toner") || nameLower.includes("nước hoa hồng") || nameLower.includes("nước cân bằng") || nameLower.includes("nước thần") || originalCategorySlug === "toner") {
    childSlug = "toner";
  } else if (nameLower.includes("mặt nạ") || nameLower.includes("mask") || nameLower.includes("mặt nạ ngủ")) {
    childSlug = "mask";
  } else if (nameLower.includes("kem chống nắng") || nameLower.includes("chống nắng") || nameLower.includes("sunscreen") || nameLower.includes("sun cream") || nameLower.includes("spf")) {
    childSlug = "sunscreen";
  } else if (nameLower.includes("sáp tẩy trang") || nameLower.includes("cleansing balm")) {
    childSlug = "makeup-remover-balm";
  } else if (nameLower.includes("dầu tẩy trang") || nameLower.includes("cleansing oil")) {
    childSlug = "makeup-remover-oil";
  } else if (nameLower.includes("tẩy trang") || nameLower.includes("remover") || nameLower.includes("micellar") || originalCategorySlug === "makeup-remover") {
    childSlug = "makeup-remover-liquid";
  } else if (nameLower.includes("bông tẩy trang") || nameLower.includes("cotton pad") || nameLower.includes("cotton-pad") || nameLower.includes("silcot") || nameLower.includes("ipek")) {
    childSlug = "cotton-pad";
  } else if (nameLower.includes("kem dưỡng") || nameLower.includes("moisturizer") || nameLower.includes("water gel") || nameLower.includes("kem đêm") || nameLower.includes("kem ngày") || nameLower.includes("cream") || originalCategorySlug === "moisturizer") {
    childSlug = "moisturizer";
  } else if (nameLower.includes("son ") || nameLower.includes("son,") || nameLower.includes("son thỏi") || nameLower.includes("son kem") || nameLower.includes("son bóng") || nameLower.includes("son dưỡng") || nameLower.includes("lipstick") || nameLower.includes("lip tint") || nameLower.includes("lip balm") || nameLower.includes("lip scrub") || nameLower.includes("mặt nạ ngủ môi") || nameLower.includes("lip sleep") || nameLower.includes("rouge") || nameLower.includes("peripera ink") || originalCategorySlug === "lipstick") {
    childSlug = "lipstick";
  } else if (nameLower.includes("má hồng") || nameLower.includes("blush") || nameLower.includes("phấn má") || originalCategorySlug === "blush") {
    childSlug = "blush";
  } else if (nameLower.includes("phấn mắt") || nameLower.includes("eyeshadow") || nameLower.includes("eye palette") || nameLower.includes("nhũ mắt") || nameLower.includes("màu mắt") || originalCategorySlug === "eyeshadow") {
    childSlug = "eyeshadow";
  } else if (nameLower.includes("mascara") || nameLower.includes("chuốt mi") || originalCategorySlug === "mascara") {
    childSlug = "mascara";
  } else if (nameLower.includes("kẻ mày") || nameLower.includes("chân mày") || nameLower.includes("eyebrow") || originalCategorySlug === "eyebrow") {
    childSlug = "eyebrow";
  } else if (nameLower.includes("kẻ mắt") || nameLower.includes("eyeliner") || nameLower.includes("eye-liner") || originalCategorySlug === "eye-liner") {
    childSlug = "eyeliner";
  } else if (nameLower.includes("cushion") || nameLower.includes("phấn nước")) {
    childSlug = "cushion";
  } else if (nameLower.includes("kem nền") || nameLower.includes("foundation") || nameLower.includes("bb cream") || nameLower.includes("cc cream") || originalCategorySlug === "foundation") {
    childSlug = "foundation";
  } else if (nameLower.includes("phấn phủ") || nameLower.includes("powder") || originalCategorySlug === "powder") {
    childSlug = "powder";
  } else if (nameLower.includes("che khuyết điểm") || nameLower.includes("concealer") || nameLower.includes("khuyết điểm")) {
    childSlug = "concealer";
  } else if (nameLower.includes("triệt sắc") || nameLower.includes("color corrector")) {
    childSlug = "color-corrector";
  } else if (nameLower.includes("tạo khối") || nameLower.includes("contour") || nameLower.includes("shading")) {
    childSlug = "contour";
  } else if (nameLower.includes("bắt sáng") || nameLower.includes("highlighter") || nameLower.includes("highlight")) {
    childSlug = "highlighter";
  } else if (nameLower.includes("kem lót") || nameLower.includes("primer")) {
    childSlug = "primer";
  } else if (nameLower.includes("xịt khóa nền") || nameLower.includes("xịt khóa") || nameLower.includes("setting spray") || nameLower.includes("xịt cố định")) {
    childSlug = "setting-spray";
  } else {
    // defaults:
    if (originalCategorySlug === "serum-essence" || nameLower.includes("serum") || nameLower.includes("tinh chất") || nameLower.includes("ampoule")) {
      childSlug = "serum";
    } else if (originalCategorySlug === "mask") {
      childSlug = "mask";
    } else if (originalCategorySlug === "hair-care") {
      childSlug = "hair-serum";
    } else {
      const makeupBrands = ["3ce", "romand", "focallure", "judydoll", "carslan", "florasis", "bbia", "colorkey", "into you", "out of office", "perfect diary", "veecci", "funny elves", "maybelline", "clio", "tfit", "forencos", "the saem", "peripera", "real techniques"];
      if (makeupBrands.includes(brand.toLowerCase())) {
        childSlug = "lipstick";
      } else {
        childSlug = "serum";
      }
    }
  }

  // 4. Map parent slugs
  const parentSlugs = new Set<string>();
  const skincareSlugs = ["cleanser", "toner", "serum", "moisturizer", "mask", "sunscreen", "makeup-remover-liquid", "makeup-remover-balm", "makeup-remover-oil", "cotton-pad", "exfoliator", "facial-mist"];
  const makeupSlugs = ["foundation", "cushion", "powder", "concealer", "color-corrector", "blush", "contour", "highlighter", "lipstick", "eyeshadow", "mascara", "eyebrow", "eyeliner", "primer", "setting-spray"];
  const hairSlugs = ["shampoo", "conditioner", "hair-serum", "hair-mask"];
  const fragranceSlugs = ["perfume-women", "perfume-men", "body-mist"];

  if (skincareSlugs.includes(childSlug)) {
    parentSlugs.add("skincare");
  } else if (makeupSlugs.includes(childSlug)) {
    parentSlugs.add("makeup");
  } else if (hairSlugs.includes(childSlug)) {
    parentSlugs.add("hair-care");
  } else if (fragranceSlugs.includes(childSlug)) {
    parentSlugs.add("fragrance");
  } else {
    parentSlugs.add("skincare");
  }

  return { brand, childSlug, parentSlugs: [...parentSlugs] };
}

function descriptionHtml(product: SourceProduct) {
  return [
    `<p>${product.benefits}</p>`,
    `<p><strong>Thành phần nổi bật:</strong> ${product.ingredients}</p>`,
    `<p><strong>Phù hợp:</strong> ${product.skinType || "Mọi loại da"}.</p>`,
    `<p><strong>Hướng dẫn sử dụng:</strong> ${product.howToUse}</p>`,
  ].join("");
}

function validateProducts(products: SourceProduct[]) {
  const required = ["name", "brand", "image", "sourceUrl", "ingredients", "benefits", "howToUse"] as const;
  const invalid = products.filter((p) =>
    required.some((key) => !String(p[key] ?? "").trim()) ||
    (!p.image.startsWith("https://") && !p.image.startsWith("/product-images/")) ||
    !p.sourceUrl.startsWith("https://") ||
    p.price < 20_000,
  );
  if (invalid.length) {
    throw new Error(`Seed validation failed for ${invalid.length} products: ${invalid.slice(0, 5).map((p) => p.name).join(", ")}`);
  }
  if (products.length < 100) {
    throw new Error(`Need at least 100 products, got ${products.length}`);
  }

  const parentCounts = new Map(parentCategories.map((c) => [c.slug, 0]));
  for (const p of products) {
    const { parentSlugs } = classifyProductByName(p.name, p.brand, p.categorySlug);
    for (const slug of parentSlugs) {
      parentCounts.set(slug, (parentCounts.get(slug) ?? 0) + 1);
    }
  }
  const low = [...parentCounts.entries()].filter(([slug, count]) => count < 3);
  if (low.length) {
    throw new Error(`Parent categories below 3 products: ${low.map(([slug, count]) => `${slug}=${count}`).join(", ")}`);
  }
}

async function clearCatalog() {
  await prisma.review.deleteMany();
  await prisma.productTag.deleteMany();
  await prisma.categoryProduct.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.coupon.deleteMany();
}

const newProducts: SourceProduct[] = [
  {
    name: "Bông Tẩy Trang Silcot Cơ Bản 82 Miếng",
    slug: "bong-tay-trang-silcot-co-ban-82-mieng",
    brand: "Silcot",
    categorySlug: "cotton-pad",
    price: 38000,
    compareAtPrice: 45000,
    image: "https://media.hasaki.vn/wysiwyg/product/100230069/100230069-1.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/bong-tay-trang-silcot-hop-82-mieng-3047.html",
    volume: "82 Miếng",
    skinType: "Mọi loại da",
    origin: "Nhật Bản",
    ingredients: "100% sợi bông tự nhiên mềm mịn.",
    benefits: "Bông tẩy trang Silcot được làm từ 100% bông tự nhiên, thiết kế dạng túi thông minh không để lại xơ bông trên da. Giúp tẩy trang và làm sạch da hiệu quả, tiết kiệm dung dịch dưỡng da.",
    howToUse: "Thấm nước tẩy trang hoặc nước hoa hồng lên miếng bông rồi nhẹ nhàng lau sạch khắp khuôn mặt.",
    segment: "Bình dân"
  },
  {
    name: "Bông Tẩy Trang Ipek 150 Miếng",
    slug: "bong-tay-trang-ipek-150-mieng",
    brand: "Ipek",
    categorySlug: "cotton-pad",
    price: 45000,
    compareAtPrice: 55000,
    image: "https://media.hcdn.vn/catalog/product/f/a/facebook-dynamic-bong-tay-trang-ipek-150-mieng-1774331390.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/bong-tay-trang-ipek-150-mieng-1218.html",
    volume: "150 Miếng",
    skinType: "Mọi loại da",
    origin: "Thổ Nhĩ Kỳ",
    ingredients: "100% cotton thiên nhiên.",
    benefits: "Bông tẩy trang Ipek với công nghệ sản xuất tiên tiến giúp bông mịn, dai và không bị xơ. Mặt bông dập viền chắc chắn, thích hợp dùng để tẩy trang và thoa toner.",
    howToUse: "Thấm dung dịch tẩy trang lau mặt, hoặc thấm toner đắp lotion mask.",
    segment: "Bình dân"
  },
  {
    name: "Bông Mút Trang Điểm Real Techniques Miracle Complexion Sponge",
    slug: "bong-mut-trang-diem-real-techniques-miracle-complexion-sponge",
    brand: "Real Techniques",
    categorySlug: "makeup-sponge",
    price: 125000,
    compareAtPrice: 155000,
    image: "https://media.hcdn.vn/catalog/product/g/o/google-shopping-mut-trang-diem-real-techniques-miracle-complexion-sponge.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/bong-mut-trang-diem-real-techniques-1-cai-7503.html",
    volume: "1 Cái",
    skinType: "Mọi loại da",
    origin: "Mỹ",
    ingredients: "Polyurethane foam không chứa latex.",
    benefits: "Mút trang điểm RT Miracle Complexion Sponge đa chức năng giúp tạo lớp nền mịn màng hoàn hảo. Thiết kế 3 trong 1: mặt phẳng để tạo khối/tán vùng rộng, đầu nhọn cho vùng khóe mắt/mũi, mặt tròn tán đều toàn bộ gương mặt.",
    howToUse: "Làm ẩm mút trước khi dùng để lớp nền căng bóng mướt mịn. Dặm nhẹ sản phẩm nền lên da, tránh miết mút.",
    segment: "Trung cấp"
  },
  {
    name: "Cọ Phấn Má Hồng Đầu Tròn Lông Mềm Real Techniques",
    slug: "co-phan-ma-hong-dau-tron-long-mem-real-techniques",
    brand: "Real Techniques",
    categorySlug: "makeup-brush",
    price: 185000,
    compareAtPrice: 220000,
    image: "https://realtechniques.com/cdn/shop/products/1407-RT-BLUSH-BRUSH-OUT-M-scaled.jpg?v=1644424905",
    sourceUrl: "https://hasaki.vn/san-pham/co-danh-ma-hong-real-techniques-7506.html",
    volume: "1 Cái",
    skinType: "Mọi loại da",
    origin: "Mỹ",
    ingredients: "Sợi tổng hợp UltraPlush tổng hợp cao cấp.",
    benefits: "Cọ má hồng Real Techniques Blush Brush sở hữu đầu cọ to tròn, lông cọ cực kỳ mềm mịn giúp lấy phấn vừa đủ và tán phấn đều màu, tự nhiên trên gò má mà không gây châm chích.",
    howToUse: "Dùng cọ quét nhẹ lên phấn má, gõ nhẹ cọ để rũ bớt phấn thừa rồi tán nhẹ nhàng lên gò má theo hướng chéo lên.",
    segment: "Trung cấp"
  },
  {
    name: "Bộ Cọ Trang Điểm Everyday Essentials Real Techniques (4 Cọ + 1 Mút)",
    slug: "bo-co-trang-diem-everyday-essentials-real-techniques-4-co-1-mut",
    brand: "Real Techniques",
    categorySlug: "makeup-brush",
    price: 420000,
    compareAtPrice: 490000,
    image: "https://realtechniques.com/cdn/shop/files/1786_RT_EverydayEssentialsSet_OOP_Front_300dpiRGB_43d4fd29-39b4-4777-b419-cb2897a8ad71.jpg?v=1683303836",
    sourceUrl: "https://hasaki.vn/san-pham/bo-co-trang-diem-real-techniques-5-mon-everyday-essentials-84617.html",
    volume: "Set 5 Món",
    skinType: "Mọi loại da",
    origin: "Mỹ",
    ingredients: "Sợi tổng hợp UltraPlush, thân cọ nhôm siêu nhẹ.",
    benefits: "Bộ cọ trang điểm Real Techniques Everyday Essentials là bộ cọ chuyên nghiệp cơ bản gồm 4 cây cọ cho mặt, má, mắt và 1 miếng mút nền nổi tiếng. Đầy đủ dụng cụ để tạo nên lớp makeup rạng rỡ mỗi ngày.",
    howToUse: "Cọ RT400 dùng đánh má hồng/phấn phủ; RT300 tán phấn mắt; RT402 phủ phấn highlight/phấn nén; RT200 tán kem nền dạng lỏng; Mút nền dùng tán kem nền ẩm.",
    segment: "Cao cấp"
  },
  {
    name: "Serum La Roche-Posay Hyalu B5 Căng Bóng Phục Hồi 30ml",
    slug: "serum-la-roche-posay-hyalu-b5-cang-bong-phuc-hoi-30ml",
    brand: "La Roche-Posay",
    categorySlug: "serum-b5",
    price: 850000,
    compareAtPrice: 950000,
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/duong-chat-la-roche-posay-giup-tai-tao-phuc-hoi-da-30ml-74312.html",
    volume: "30ml",
    skinType: "Da nhạy cảm, da thiếu ẩm, da có nếp nhăn",
    origin: "Pháp",
    ingredients: "Hyaluronic Acid, Vitamin B5, Madecassoside.",
    benefits: "Serum phục hồi B5 hàng đầu từ Pháp giúp tái tạo tế bào da, tăng cường độ ẩm tức thì và xóa mờ các nếp nhăn mảnh, mang lại làn da căng bóng mịn màng.",
    howToUse: "Thoa 3-4 giọt lên da sạch vào sáng và tối, vỗ nhẹ để tinh chất thẩm thấu.",
    segment: "Cao cấp"
  },
  {
    name: "Kem Dưỡng Phục Hồi Làm Dịu Da La Roche-Posay Cicaplast Baume B5+ 40ml",
    slug: "kem-duong-phuc-hoi-lam-diu-da-la-roche-posay-cicaplast-baume-b5-40ml",
    brand: "La Roche-Posay",
    categorySlug: "moisturizer-repair",
    price: 390000,
    compareAtPrice: 450000,
    image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-duong-la-roche-posay-lam-diu-kich-ung-phuc-hoi-da-40ml-74309.html",
    volume: "40ml",
    skinType: "Da kích ứng, nhạy cảm, tổn thương, trẻ sơ sinh và người lớn",
    origin: "Pháp",
    ingredients: "Panthenol (Vitamin B5) 5%, Madecassoside, Zinc, Tribioma.",
    benefits: "Kem dưỡng phục hồi B5+ nâng cấp giúp thúc đẩy quá trình làm lành da tổn thương nhanh hơn, làm dịu tức thì các vết đỏ rát, châm chích và kích ứng da do dùng treatment hoặc kích ứng thời tiết.",
    howToUse: "Thoa một lớp mỏng lên vùng da bị kích ứng/tổn thương sau khi đã làm sạch, ngày 2 lần.",
    segment: "Trung cấp"
  },
  {
    name: "Kem Dưỡng Ẩm Neutrogena Hydro Boost Water Gel 50g",
    slug: "kem-duong-am-neutrogena-hydro-boost-water-gel-50g",
    brand: "Neutrogena",
    categorySlug: "moisturizer-hydrate",
    price: 320,
    priceMax: 320000,
    compareAtPrice: 380000,
    image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/gel-duong-am-neutrogena-danh-cho-da-dau-50g-7605.html",
    volume: "50g",
    skinType: "Da dầu, da hỗn hợp thiên dầu",
    origin: "Mỹ",
    ingredients: "Hyaluronic Acid, Glycerin, Olive Extract.",
    benefits: "Kem dưỡng ẩm dạng gel mỏng nhẹ Neutrogena Hydro Boost cấp nước tức thì cho làn da ngậm nước suốt 72 giờ, kiềm dầu tốt và thấm nhanh tuyệt đối, không gây bít tắc lỗ chân lông sinh mụn.",
    howToUse: "Lấy một lượng gel thoa đều lên da sạch sau bước serum, massage nhẹ nhàng.",
    segment: "Trung cấp"
  },
  {
    name: "Son Tint Bóng Romand Juicy Lasting Tint Màu 23 Nucadamia - Hồng Nâu Đất 5.5g",
    slug: "son-tint-bong-romand-juicy-lasting-tint-mau-23-nucadamia-5-5g",
    brand: "Romand",
    categorySlug: "lipstick",
    price: 180000,
    compareAtPrice: 220000,
    image: "https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/son-tint-bong-romand-juicy-lasting-tint-23-nucadamia-94103.html",
    volume: "5.5g",
    skinType: "Mọi loại môi",
    origin: "Hàn Quốc",
    ingredients: "Purified Water, Octyldodecanol, Dimethicone, Denatured Alcohol.",
    benefits: "Son tint bóng Romand Juicy Lasting Tint với chất son gel trong trẻo tạo hiệu ứng đôi môi căng mọng như ngậm nước. Màu 23 Nucadamia hồng nâu đất thời thượng, dễ dùng và lâu trôi.",
    howToUse: "Thoa son từ lòng môi ra ngoài, bặm nhẹ môi. Thoa thêm lớp nữa để tăng độ bóng.",
    segment: "Bình dân"
  },
  {
    name: "Cushion Laneige Neo Matte SPF42 PA++ 15g",
    slug: "cushion-laneige-neo-matte-spf42-pa-15g",
    brand: "Laneige",
    categorySlug: "cushion",
    price: 480000,
    compareAtPrice: 550000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/phan-nuoc-laneige-neo-matte-spf42-pa-15g-35-green-91041.html",
    volume: "15g",
    skinType: "Da dầu, da hỗn hợp",
    origin: "Hàn Quốc",
    ingredients: "Titanium Dioxide, Zinc Oxide, Niacinamide, Adenosine.",
    benefits: "Phấn nước cushion Laneige Neo Matte mang lại lớp nền siêu mỏng nhẹ, che phủ lỗ chân lông và khuyết điểm hoàn hảo, kiềm dầu vượt trội suốt 24h và chống trôi do mồ hôi.",
    howToUse: "Dùng bông mút đi kèm ấn nhẹ lấy phấn, dặm đều khắp khuôn mặt cho đến khi đạt độ che phủ mong muốn.",
    segment: "Cao cấp"
  },
  {
    name: "Tinh Chất Vitamin C Garnier Sáng Da Mờ Thâm 30ml",
    slug: "tinh-chat-vitamin-c-garnier-sang-da-mo-tham-30ml",
    brand: "Garnier",
    categorySlug: "serum-vitamin-c",
    price: 259000,
    compareAtPrice: 299000,
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/tinh-chat-garnier-tang-cuong-sang-da-mo-tham-30ml-93041.html",
    volume: "30ml",
    skinType: "Mọi loại da, đặc biệt da sạm màu, thâm mụn",
    origin: "Pháp",
    ingredients: "30x Vitamin C Booster, Niacinamide, Salicylic Acid, Yuzu Lemon.",
    benefits: "Serum Vitamin C Garnier thế hệ mới với công thức gấp 30 lần Vitamin C và chiết xuất chanh Yuzu đậm đặc giúp làm sáng da, làm mờ các vết thâm mụn cứng đầu chỉ sau 3 ngày.",
    howToUse: "Nhỏ vài giọt lên lòng bàn tay, thoa đều lên da mặt và cổ sạch trước khi thoa kem dưỡng ẩm.",
    segment: "Bình dân"
  },
  {
    name: "Tinh Chất Rau Má Skin1004 Madagascar Centella Ampoule 55ml",
    slug: "tinh-chat-rau-ma-skin1004-madagascar-centella-ampoule-55ml",
    brand: "Skin1004",
    categorySlug: "serum-b5",
    price: 290000,
    compareAtPrice: 350000,
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/tinh-chat-rau-ma-skin1004-lam-diu-da-55ml-78013.html",
    volume: "55ml",
    skinType: "Da mụn, da nhạy cảm, dễ kích ứng",
    origin: "Hàn Quốc",
    ingredients: "100% Centella Asiatica Extract.",
    benefits: "Tinh chất rau má Skin1004 chứa chiết xuất rau má Madagascar tự nhiên tinh khiết giúp kháng viêm, làm dịu vùng da mụn sưng đỏ, làm lành vết thương và cấp ẩm dịu nhẹ.",
    howToUse: "Sau khi rửa sạch mặt và thoa nước hoa hồng, lấy một lượng vừa đủ vỗ đều lên mặt.",
    segment: "Bình dân"
  },
  {
    name: "Serum Tẩy Tế Bào Chết Hóa Học The Ordinary Lactic Acid 10% + HA 30ml",
    slug: "serum-tay-te-bao-chet-hoa-hoc-the-ordinary-lactic-acid-10-ha-30ml",
    brand: "The Ordinary",
    categorySlug: "serum-acne-exfoliator",
    price: 245000,
    compareAtPrice: 295000,
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/tinh-chat-the-ordinary-tay-te-bao-chet-hoa-hoc-30ml-82012.html",
    volume: "30ml",
    skinType: "Mọi loại da, da sần sùi, không đều màu",
    origin: "Canada",
    ingredients: "Lactic Acid 10%, Hyaluronic Acid, Tasmanian Pepperberry.",
    benefits: "Serum tẩy tế bào chết hóa học nhẹ dịu The Ordinary Lactic Acid 10% giúp loại bỏ các lớp sừng cằn cỗi trên da, cải thiện kết cấu da thô ráp, làm mờ thâm mụn và dưỡng sáng da căng mọng.",
    howToUse: "Sử dụng vào buổi tối, thoa một lượng nhỏ lên da sạch. Tránh vùng mắt. Dùng 2-3 lần một tuần.",
    segment: "Bình dân"
  },
  {
    name: "Kem Che Khuyết Điểm The Saem Cover Perfection Tip Concealer 6.5g",
    slug: "kem-che-khuyet-diem-the-saem-cover-perfection-tip-concealer-6-5g",
    brand: "The Saem",
    categorySlug: "concealer",
    price: 85000,
    compareAtPrice: 110000,
    image: "https://images.unsplash.com/photo-1631730359575-38e4755d772b?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-che-khuyet-diem-the-saem-chong-nang-6-5g-1-5-6804.html",
    volume: "6.5g",
    skinType: "Mọi loại da",
    origin: "Hàn Quốc",
    ingredients: "Titanium Dioxide, Water, Cyclopentasiloxane, Phenyl Trimethicone.",
    benefits: "Kem che khuyết điểm The Saem Cover Perfection Tip Concealer với chất kem lỏng mịn, độ che phủ cực cao giúp che sạch quầng thâm mắt, thâm mụn, tàn nhang và các khuyết điểm khác trên gương mặt một cách hoàn hảo mà không bị mốc da.",
    howToUse: "Chấm một lượng nhỏ lên vùng da cần che khuyết điểm, dùng ngón tay hoặc cọ/mút trang điểm tán đều nhẹ nhàng.",
    segment: "Bình dân"
  },
  {
    name: "Kem Che Khuyết Điểm Maybelline Fit Me Concealer 6.8ml",
    slug: "kem-che-khuyet-diem-maybelline-fit-me-concealer-6-8ml",
    brand: "Maybelline",
    categorySlug: "concealer",
    price: 155000,
    compareAtPrice: 185000,
    image: "https://images.unsplash.com/photo-1631730359575-38e4755d772b?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-che-khuyet-diem-min-nhe-maybelline-fit-me-10-light-7043.html",
    volume: "6.8ml",
    skinType: "Mọi loại da, da dầu, nhạy cảm",
    origin: "Mỹ",
    ingredients: "Glycerin, Chamomilla Recutita Flower Extract, Aqua/Water.",
    benefits: "Che khuyết điểm Maybelline Fit Me Concealer mỏng nhẹ, độ che phủ trung bình đến cao giúp làm đều tông da, che phủ các khuyết điểm tự nhiên. Công thức không dầu, không hương liệu, không gây mụn.",
    howToUse: "Dùng đầu cọ chấm kem lên vùng da thâm mụn hoặc dưới mắt, tán đều bằng mút hoặc ngón tay.",
    segment: "Trung cấp"
  },
  {
    name: "Bảng Triệt Sắc Che Khuyết Điểm Catrice Allround Concealer Palette 6g",
    slug: "bang-triet-sac-che-khuyet-diem-catrice-allround-concealer-palette-6g",
    brand: "Catrice",
    categorySlug: "color-corrector",
    price: 115000,
    compareAtPrice: 140000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/bang-che-khuyet-diem-catrice-allround-palette-6g-2503.html",
    volume: "6g",
    skinType: "Mọi loại da",
    origin: "Đức",
    ingredients: "Ethylhexyl Palmitate, Aluminum Starch Octenylsuccinate, Caprylic/Capric Triglyceride.",
    benefits: "Bảng triệt sắc và che khuyết điểm 5 ô màu chuyên nghiệp của Catrice giúp giải quyết mọi vấn đề da: màu xanh lá trung hòa sắc đỏ mụn, màu hồng giảm quầng thâm mắt, màu nâu tạo khối nhẹ, các tông beige che khuyết điểm thông thường.",
    howToUse: "Dùng cọ hoặc đầu ngón tay lấy màu sắc phù hợp chấm lên vùng da cần hiệu chỉnh trước khi đánh kem nền/cushion.",
    segment: "Bình dân"
  },
  {
    name: "Bảng Che Khuyết Điểm Triệt Sắc Judydoll Multi-color Concealer Palette 5.6g",
    slug: "bang-che-khuyet-diem-triet-sac-judydoll-multi-color-concealer-palette-5-6g",
    brand: "Judydoll",
    categorySlug: "color-corrector",
    price: 175000,
    compareAtPrice: 210000,
    image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/bang-che-khuyet-diem-triet-sac-judydoll-5-o",
    volume: "5.6g",
    skinType: "Mọi loại da, kể cả da nhạy cảm",
    origin: "Trung Quốc",
    ingredients: "Squalane, Silica, Dimethicone Crosspolymer.",
    benefits: "Bảng che khuyết điểm triệt sắc 5 ô Judydoll có chất kem mềm ẩm, mướt mịn, độ bám dính tốt không gây rãnh nhăn. Giúp hiệu chỉnh sắc tố da tối ưu, tạo hiệu ứng lớp nền đều màu, mịn màng không tì vết.",
    howToUse: "Sử dụng màu cam đào che quầng thâm, xanh lá che mụn đỏ, và các ô beige che vết thâm sạm.",
    segment: "Trung cấp"
  },
  {
    name: "Phấn Tạo Khối 3 Ô Too Cool For School Artclass By Rodin Shading 9.5g",
    slug: "phan-tao-khoi-3-o-too-cool-for-school-artclass-by-rodin-shading-9-5g",
    brand: "Too Cool For School",
    categorySlug: "contour",
    price: 235000,
    compareAtPrice: 280000,
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/phan-tao-khoi-3-o-too-cool-for-school-artclass-by-rodin-shading-9-5g",
    volume: "9.5g",
    skinType: "Mọi loại da",
    origin: "Hàn Quốc",
    ingredients: "Talc, Mica, Pentaerythrityl Tetraethylhexanoate, Nylon-12.",
    benefits: "Phấn tạo khối quốc dân với 3 ô màu tích hợp tiện lợi trong 1 hộp, giúp tạo hiệu ứng góc cạnh cho khuôn mặt, sống mũi và vùng xương quai xanh tự nhiên nhất. Chất phấn mịn lì bám tốt.",
    howToUse: "Dùng cọ quét đều 3 màu để tạo khối trán/quai hàm, hoặc dùng từng màu nhạt cho mũi và màu đậm cho gò má.",
    segment: "Trung cấp"
  },
  {
    name: "Bảng Tạo Khối Và Bắt Sáng Judydoll Highlight & Contour Palette 9g",
    slug: "bang-tao-khoi-va-bat-sang-judydoll-highlight-contour-palette-9g",
    brand: "Judydoll",
    categorySlug: "contour",
    price: 195000,
    compareAtPrice: 230000,
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/bang-tao-khoi-va-bat-sang-judydoll-highlight-contour-palette",
    volume: "9g",
    skinType: "Mọi loại da",
    origin: "Trung Quốc",
    ingredients: "Synthetic Fluorphlogopite, Talc, Magnesium Stearate.",
    benefits: "Bảng tạo khối kết hợp highlight đa năng của Judydoll gồm 4 ô màu: bắt sáng lì, bắt sáng nhũ ngọc trai, tạo khối mũi tông lạnh và tạo khối má tông ấm. Giúp tạo chiều sâu gương mặt 3D thanh thoát.",
    howToUse: "Dùng cọ phủ ô tạo khối lên vùng trũng má/sống mũi, dùng cọ nhỏ dặm phấn bắt sáng lên đỉnh mũi, gò má và nhân trung.",
    segment: "Trung cấp"
  },
  {
    name: "Phấn Bắt Sáng Ngọc Trai Catrice High Glow Mineral Highlighting Powder 8g",
    slug: "phan-bat-sang-ngoc-trai-catrice-high-glow-mineral-highlighting-powder-8g",
    brand: "Catrice",
    categorySlug: "highlighter",
    price: 145000,
    compareAtPrice: 180000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/phan-bat-sang-catrice-010-light-infusion-8g-7201.html",
    volume: "8g",
    skinType: "Mọi loại da",
    origin: "Đức",
    ingredients: "Mica, Dimethicone, Silica, Zinc Stearate.",
    benefits: "Phấn bắt sáng Catrice High Glow với công thức phấn khoáng nướng ngọc trai siêu mịn giúp tạo độ bóng khỏe căng mướt cho làn da. Hiệu ứng bắt sáng tự nhiên lấp lánh dưới mọi góc độ.",
    howToUse: "Dùng cọ quét nhẹ phấn lên xương gò má, đỉnh sống mũi, nhân trung và cằm sau khi hoàn thành các bước nền.",
    segment: "Bình dân"
  },
  {
    name: "Phấn Bắt Sáng Ánh Nhũ Ngọc Trai Judydoll Iron Strong Highlight 3g",
    slug: "phan-bat-sang-anh-nhu-ngoc-trai-judydoll-iron-strong-highlight-3g",
    brand: "Judydoll",
    categorySlug: "highlighter",
    price: 125000,
    compareAtPrice: 155000,
    image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/phan-bat-sang-anh-nhu-ngoc-trai-judydoll-highlight",
    volume: "3g",
    skinType: "Mọi loại da",
    origin: "Trung Quốc",
    ingredients: "Silica, Methicone, Ethylhexylglycerin.",
    benefits: "Phấn bắt sáng nhũ mịn Judydoll Iron Strong với thiết kế nhỏ gọn, hạt phấn nhũ siêu mịn bám da cực tốt mà không làm lộ lỗ chân lông. Tạo hiệu ứng gò má căng bóng chuẩn Hàn Quốc.",
    howToUse: "Sử dụng ngón tay hoặc cọ nhỏ quét lên gò má, đầu mắt, đầu mũi để tạo điểm nhấn bắt sáng lấp lánh.",
    segment: "Bình dân"
  },
  {
    name: "Kem Che Khuyết Điểm TFIT Cover Up Pro Concealer 15g",
    slug: "kem-che-khuyet-diem-tfit-cover-up-pro-concealer-15g",
    brand: "TFIT",
    categorySlug: "concealer",
    price: 145000,
    compareAtPrice: 180000,
    image: "https://images.unsplash.com/photo-1631730359575-38e4755d772b?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-che-khuyet-diem-tfit-3-o-15g-10243.html",
    volume: "15g",
    skinType: "Mọi loại da",
    origin: "Hàn Quốc",
    ingredients: "Caprylic/Capric Triglyceride, Titanium Dioxide, Polyethylene, Mica.",
    benefits: "Kem che khuyết điểm 3 ô chuyên nghiệp TFIT Cover Up Pro Concealer sở hữu độ che phủ đỉnh cao, chất kem mịn ẩm, che phủ sẹo, mụn đỏ, tàn nhang và quầng thâm mắt hiệu quả mà không mốc xỉn màu.",
    howToUse: "Dùng cọ hoặc ngón tay pha trộn các ô màu phù hợp rồi dặm nhẹ lên các khuyết điểm cần che phủ.",
    segment: "Trung cấp"
  },
  {
    name: "Kem Che Khuyết Điểm NARS Radiant Creamy Concealer 6ml",
    slug: "kem-che-khuyet-diem-nars-radiant-creamy-concealer-6ml",
    brand: "NARS",
    categorySlug: "concealer",
    price: 790000,
    compareAtPrice: 890000,
    image: "https://images.unsplash.com/photo-1631730359575-38e4755d772b?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-che-khuyet-diem-nars-radiant-creamy-concealer-custard-6ml-93402.html",
    volume: "6ml",
    skinType: "Mọi loại da, da khô, nhạy cảm",
    origin: "Mỹ",
    ingredients: "Water, Dimethicone, Hydrogenated Polydecene, Propanediol.",
    benefits: "NARS Radiant Creamy Concealer là kem che khuyết điểm cao cấp với công thức mỏng nhẹ chứa hạt khoáng tán sáng. Đem lại độ che phủ hoàn hảo, làm mờ nếp nhăn và quầng thâm tức thì mà không lộ vệt kem.",
    howToUse: "Chấm trực tiếp từ đầu cọ lên da và tán đều bằng cọ hoặc mút nền.",
    segment: "Cao cấp"
  },
  {
    name: "Kem Che Khuyết Điểm Clio Kill Cover Liquid Concealer 7g",
    slug: "kem-che-khuyet-diem-clio-kill-cover-liquid-concealer-7g",
    brand: "Clio",
    categorySlug: "concealer",
    price: 260000,
    compareAtPrice: 320000,
    image: "https://images.unsplash.com/photo-1631730359575-38e4755d772b?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/kem-che-khuyet-diem-clio-kill-cover-liquid-concealer",
    volume: "7g",
    skinType: "Da dầu, hỗn hợp dầu, thâm mụn nặng",
    origin: "Hàn Quốc",
    ingredients: "Cyclopentasiloxane, Butylene Glycol, Centella Asiatica Extract.",
    benefits: "Clio Kill Cover Liquid Concealer mang đến độ che phủ tuyệt đối (Full Coverage) dễ dàng che giấu các nốt thâm mụn sậm màu, quầng thâm sẫm. Độ bám màu bền bỉ suốt cả ngày dài.",
    howToUse: "Chấm một lượng nhỏ lên khuyết điểm rồi tán mịn vùng viền kem bằng mút trang điểm.",
    segment: "Trung cấp"
  },
  {
    name: "Phấn Nước Cushion Clio Kill Cover The New Founwear SPF50+ 15g",
    slug: "phan-nuoc-cushion-clio-kill-cover-the-new-founwear-spf50-15g",
    brand: "Clio",
    categorySlug: "cushion",
    price: 490000,
    compareAtPrice: 590000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/phan-nuoc-clio-kill-cover-the-new-founwear-cushion",
    volume: "15g",
    skinType: "Da dầu, lỗ chân lông to",
    origin: "Hàn Quốc",
    ingredients: "Niacinamide, Adenosine, Titanium Dioxide.",
    benefits: "Cushion Clio thế hệ mới mỏng nhẹ hơn nhưng độ che phủ nâng cấp vượt bậc. Che phủ lỗ chân lông và khuyết điểm mụn hoàn hảo, giữ lớp trang điểm mịn lì suốt 72 giờ không xỉn màu.",
    howToUse: "Dùng bông phấn ấn nhẹ để lấy kem, dặm đều khắp khuôn mặt cho đến khi có lớp nền mịn lì.",
    segment: "Cao cấp"
  },
  {
    name: "Phấn Nước Cushion Mistine Cover Matte SPF50+ PA+++ 13g",
    slug: "phan-nuoc-cushion-mistine-cover-matte-spf50-pa-13g",
    brand: "Mistine",
    categorySlug: "cushion",
    price: 280000,
    compareAtPrice: 340000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/phan-nuoc-mistine-cover-matte-cushion",
    volume: "13g",
    skinType: "Da dầu, da hỗn hợp",
    origin: "Thái Lan",
    ingredients: "Zinc Oxide, Centella Extract, Silica, Tea Tree Oil.",
    benefits: "Cushion Mistine Cover Matte chống nắng phổ rộng và che phủ mụn đỏ hoàn hảo. Khả năng kiềm dầu tối ưu, bền màu không trôi trong thời tiết nắng nóng ẩm ướt.",
    howToUse: "Dùng mút dặm nhẹ phấn nước từ trung tâm khuôn mặt ra ngoài, phủ dày hơn ở vùng thâm.",
    segment: "Trung cấp"
  },
  {
    name: "Bảng Phấn Mắt Clio Pro Eye Palette 10 Ô Mơ Mộng",
    slug: "bang-phan-mat-clio-pro-eye-palette-10-o-mo-mong",
    brand: "Clio",
    categorySlug: "eyeshadow",
    price: 395000,
    compareAtPrice: 480000,
    image: "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/bang-phan-mat-clio-pro-eye-palette",
    volume: "0.6g x 10 ô",
    skinType: "Mọi loại da",
    origin: "Hàn Quốc",
    ingredients: "Talc, Mica, Nylon-12, Boron Nitride.",
    benefits: "Bảng phấn mắt 10 ô Clio Pro Eye Palette gồm nhiều chất phấn: lì, bán lì, nhũ ngọc trai và kim tuyến lấp lánh. Hạt phấn mịn, lên màu chuẩn và lâu trôi cho đôi mắt hút hồn.",
    howToUse: "Dùng cọ hoặc ngón tay tán màu nhạt làm nền mắt, màu đậm tạo chiều sâu và màu nhũ nhấn giữa bầu mắt.",
    segment: "Cao cấp"
  },
  {
    name: "Son Kem Lì Peripera Ink Velvet Lip Tint 4g",
    slug: "son-kem-li-peripera-ink-velvet-lip-tint-4g",
    brand: "Peripera",
    categorySlug: "lipstick",
    price: 145000,
    compareAtPrice: 180000,
    image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/son-kem-li-sieu-min-muot-peripera-ink-velvet",
    volume: "4g",
    skinType: "Mọi loại môi",
    origin: "Hàn Quốc",
    ingredients: "Dimethicone, Cyclopentasiloxane, Polyglyceryl-2 Triisostearate.",
    benefits: "Son kem lì velvet Peripera Ink Velvet có chất son xốp mịn như nhung, che phủ vân môi hoàn hảo và bền màu cực lâu trôi. Đem lại đôi môi mềm mịn rạng rỡ suốt ngày.",
    howToUse: "Thoa một lớp mỏng vào lòng môi rồi tán đều ra viền môi, bặm nhẹ.",
    segment: "Bình dân"
  },
  {
    name: "Son Kem Lì BBIA Last Velvet Lip Tint Version 8 5g",
    slug: "son-kem-li-bbia-last-velvet-lip-tint-version-8-5g",
    brand: "BBIA",
    categorySlug: "lipstick",
    price: 155000,
    compareAtPrice: 195000,
    image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/son-kem-li-bbia-last-velvet-lip-tint-version-8-5g",
    volume: "5g",
    skinType: "Mọi loại môi",
    origin: "Hàn Quốc",
    ingredients: "Dimethicone, Isododecane, Red 28 Lake, Iron Oxides.",
    benefits: "Son bbia Last Velvet Lip Tint nổi tiếng với chất son kem lì siêu bám, môi căng đầy quyến rũ không bị khô ráp. Phiên bản 8 với các tông màu đất ấm thịnh hành nhất.",
    howToUse: "Gạt bớt son thừa trên cọ, thoa son từ lòng môi rồi tán đều ra.",
    segment: "Bình dân"
  },
  {
    name: "Phấn Phủ Dạng Bột Perfect Diary Mineral Loose Powder 7g",
    slug: "phan-phu-dang-bot-perfect-diary-mineral-loose-powder-7g",
    brand: "Perfect Diary",
    categorySlug: "powder",
    price: 185000,
    compareAtPrice: 240000,
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/phan-phu-dang-bot-perfect-diary-mineral-loose-powder-7g",
    volume: "7g",
    skinType: "Da dầu, da hỗn hợp",
    origin: "Trung Quốc",
    ingredients: "Silica, Talc, Magnesium Stearate, Squalane.",
    benefits: "Phấn phủ bột khoáng Perfect Diary giúp kiềm dầu cực mạnh, che phủ lỗ chân lông to và tạo hiệu ứng da mịn lì như nhung. Công thức chống thấm nước giúp bảo vệ lớp trang điểm suốt 12h.",
    howToUse: "Dùng bông phấn đi kèm dặm nhẹ phấn đều khắp mặt, tập trung vùng chữ T dầu nhờn.",
    segment: "Bình dân"
  },
  {
    name: "Phấn Phủ Dạng Bột Hoa Tây Tử Florasis Fairy Peach Blossom Powder 10g",
    slug: "phan-phu-dang-bot-hoa-tay-tu-florasis-fairy-peach-blossom-powder-10g",
    brand: "Florasis",
    categorySlug: "powder",
    price: 690000,
    compareAtPrice: 790000,
    image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://florasis.com/products/fairy-peach-blossom-ultra-light-flowery-loose-powder",
    volume: "10g",
    skinType: "Mọi loại da, da nhạy cảm",
    origin: "Trung Quốc",
    ingredients: "Silk Powder, Peach Blossom Extract, Nephrite Powder.",
    benefits: "Phấn phủ cao cấp Hoa Tây Tử Florasis Fairy Peach Blossom cực kỳ siêu mịn và nhẹ như không khí. Chứa tinh chất hoa đào, bột ngọc bích giúp kiềm dầu tối đa, dưỡng ẩm nhẹ dịu và cho lớp trang điểm sáng bóng tự nhiên.",
    howToUse: "Dùng cọ hoặc bông phấn phủ một lớp bột mỏng lên toàn bộ gương mặt sau khi đánh nền.",
    segment: "Cao cấp"
  },
  {
    name: "Son Bóng Focallure Pro Juicy Glasting Tint 3g",
    slug: "son-bong-focallure-pro-juicy-glasting-tint-3g",
    brand: "Focallure",
    categorySlug: "lipstick",
    price: 75000,
    compareAtPrice: 110000,
    image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/son-bong-focallure-pro-juicy-glasting-tint",
    volume: "3g",
    skinType: "Mọi loại môi",
    origin: "Trung Quốc",
    ingredients: "Water, Glycerin, Mineral Oil, Polybutene.",
    benefits: "Son tint bóng Focallure Juicy Glasting Tint tạo hiệu ứng đôi môi căng mọng đầy đặn như pha lê. Chất son lỏng nhẹ, ẩm mượt không gây dính môi, giữ màu tươi tắn cả ngày.",
    howToUse: "Thoa đều son lên môi, đợi 30 giây để lớp bóng tự động hiển thị hoàn hảo.",
    segment: "Bình dân"
  },
  {
    name: "Son Kem Colorkey Velvet Lip Lacquer Mịn Màng 2g",
    slug: "son-kem-colorkey-velvet-lip-lacquer-min-mang-2g",
    brand: "Colorkey",
    categorySlug: "lipstick",
    price: 135000,
    compareAtPrice: 175000,
    image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/son-kem-li-colorkey-velvet-lip-lacquer",
    volume: "2g",
    skinType: "Mọi loại môi",
    origin: "Trung Quốc",
    ingredients: "Dimethicone Crosspolymer, Silica, Isododecane.",
    benefits: "Son kem lì bùn mượt Colorkey Velvet Lip Lacquer cho lớp phủ mềm mại như nhung, màu lên cực chuẩn chỉ sau một lần quẹt. Son bền màu, lâu trôi và không làm khô môi.",
    howToUse: "Tán son đều từ lòng môi ra viền môi bằng đầu cọ giọt nước đi kèm.",
    segment: "Bình dân"
  },
  {
    name: "Phấn Má Hồng NARS Blush Màu Orgasm - Hồng Đào Ánh Kim 4.8g",
    slug: "phan-ma-hong-nars-blush-mau-orgasm-4-8g",
    brand: "NARS",
    categorySlug: "blush",
    price: 850000,
    compareAtPrice: 950000,
    image: "https://images.unsplash.com/photo-1515688594390-b649af70d282?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/phan-ma-hong-nars-blush-orgasm-4-8g-83041.html",
    volume: "4.8g",
    skinType: "Mọi loại da",
    origin: "Mỹ",
    ingredients: "Talc, Zinc Stearate, Octyldodecyl Stearate, Phenoxyethanol.",
    benefits: "NARS Blush màu Orgasm là phấn má hồng cao cấp bán chạy nhất thế giới. Tông màu hồng đào pha ánh nhũ vàng lấp lánh giúp gò má sáng bừng rạng rỡ khỏe mạnh tức thì.",
    howToUse: "Dùng cọ má hồng quét nhẹ lên phấn, rũ bớt phấn thừa rồi tán nhẹ lên gò má hướng về thái dương.",
    segment: "Cao cấp"
  },
  {
    name: "Má Hồng Dạng Kem Judydoll Cushion Blush Căng Bóng 3g",
    slug: "ma-hong-dang-kem-judydoll-cushion-blush-cang-bong-3g",
    brand: "Judydoll",
    categorySlug: "blush",
    price: 135000,
    compareAtPrice: 165000,
    image: "https://images.unsplash.com/photo-1631214524020-5e1857516738?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/ma-hong-dang-kem-judydoll-cushion-blush",
    volume: "3g",
    skinType: "Mọi loại da",
    origin: "Trung Quốc",
    ingredients: "Squalane, Jojoba Seed Oil, Mica, Pigments.",
    benefits: "Má hồng kem Judydoll Cushion Blush dạng kem nước mỏng mịn, tiệp vào da mang lại đôi má ửng hồng căng mướt trong veo tự nhiên suốt cả ngày mà không bị mốc phấn.",
    howToUse: "Dùng ngón tay hoặc mút đệm dặm nhẹ kem lên gò má và tán mịn dần xung quanh.",
    segment: "Trung cấp"
  },
  {
    name: "Bảng Phấn Mắt 9 Ô Judydoll Play Color Eyeshadow Palette Trẻ Trung",
    slug: "bang-phan-mat-9-o-judydoll-play-color-eyeshadow-palette-tre-trung",
    brand: "Judydoll",
    categorySlug: "eyeshadow",
    price: 195000,
    compareAtPrice: 240000,
    image: "https://images.unsplash.com/photo-1498843053639-170ff2122f35?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://thegioiskinfood.com/products/bang-phan-mat-judydoll",
    volume: "9g",
    skinType: "Mọi loại da",
    origin: "Trung Quốc",
    ingredients: "Talc, Mica, Polyethylene Terephthalate, Silica.",
    benefits: "Bảng phấn mắt 9 ô màu tươi tắn rực rỡ của Judydoll tích hợp phấn mắt, má hồng và highlight cực tiện lợi. Hạt phấn siêu mịn lên màu cực xinh, thích hợp cho trang điểm đi học, đi chơi.",
    howToUse: "Tán phấn bằng cọ mắt từ tông nhạt làm nền đến tông đậm nhấn đuôi mắt, phủ nhũ lấp lánh.",
    segment: "Trung cấp"
  },
  {
    name: "Dầu Gội Bưởi Cocoon Giảm Rụng Tóc 310ml",
    slug: "dau-goi-buoi-cocoon-giam-rung-toc-310ml",
    brand: "Cocoon",
    categorySlug: "hair-care",
    price: 245000,
    compareAtPrice: 285000,
    image: "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/dau-goi-buoi-cocoon-giam-rung-toc-310ml.html",
    volume: "310ml",
    skinType: "Mọi loại tóc",
    origin: "Việt Nam",
    ingredients: "Tinh dầu vỏ bưởi tự nhiên, hoạt chất Xylishine, Baicapil, Vitamin B5.",
    benefits: "Dầu gội bưởi Cocoon với công thức dịu nhẹ từ tinh dầu vỏ bưởi truyền thống kết hợp các hoạt chất tiên tiến giúp làm sạch tóc, giảm gãy rụng và kích thích mọc tóc hiệu quả.",
    howToUse: "Thoa đều dầu gội lên tóc ướt, massage nhẹ nhàng da đầu và xả sạch với nước.",
    segment: "Trung cấp"
  },
  {
    name: "Dầu Xả Bưởi Cocoon Phục Hồi Tóc 310ml",
    slug: "dau-xa-buoi-cocoon-phuc-hoi-toc-310ml",
    brand: "Cocoon",
    categorySlug: "hair-care",
    price: 245000,
    compareAtPrice: 285000,
    image: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/dau-xa-buoi-cocoon-ngan-ngua-rung-toc-310ml.html",
    volume: "310ml",
    skinType: "Mọi loại tóc",
    origin: "Việt Nam",
    ingredients: "Tinh dầu vỏ bưởi, Vitamin B5, hoạt chất dưỡng ẩm sâu.",
    benefits: "Dầu xả bưởi Cocoon giúp nuôi dưỡng sâu sợi tóc, giảm xơ rối, tăng cường độ đàn hồi và giúp mái tóc mềm mại, bóng mượt tự nhiên.",
    howToUse: "Sau khi gội đầu, thoa dầu xả lên thân và đuôi tóc, để 2-3 phút rồi xả sạch.",
    segment: "Trung cấp"
  },
  {
    name: "Tinh Dầu Bưởi Cocoon Dưỡng Tóc 140ml",
    slug: "tinh-dau-buoi-cocoon-duong-toc-140ml",
    brand: "Cocoon",
    categorySlug: "hair-care",
    price: 165000,
    compareAtPrice: 195000,
    image: "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/tinh-dau-buoi-cocoon-duong-toc-140ml.html",
    volume: "140ml",
    skinType: "Mọi loại tóc",
    origin: "Việt Nam",
    ingredients: "Tinh dầu vỏ bưởi nguyên chất, Baicapil, Vitamin B5.",
    benefits: "Serum tinh dầu bưởi Cocoon giúp dưỡng da đầu khỏe mạnh, ngăn ngừa gãy rụng tóc và nuôi dưỡng tóc mọc dày, chắc khỏe, bóng mượt từ gốc đến ngọn.",
    howToUse: "Lắc đều, xịt trực tiếp lên da đầu khi tóc khô hoặc sau khi gội và sấy nhẹ, massage nhẹ nhàng.",
    segment: "Bình dân"
  },
  {
    name: "Mặt Nạ Ủ Tóc Bưởi Cocoon Phục Hồi Chuyên Sâu 200g",
    slug: "mat-na-u-toc-buoi-cocoon-phuc-hoi-chuyen-sau-200g",
    brand: "Cocoon",
    categorySlug: "hair-care",
    price: 265000,
    compareAtPrice: 315000,
    image: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/kem-u-buoi-cocoon-phuc-hoi-toc-200g.html",
    volume: "200g",
    skinType: "Tóc khô xơ, hư tổn",
    origin: "Việt Nam",
    ingredients: "Tinh dầu bưởi, chiết xuất thảo mộc, Keratin thực vật.",
    benefits: "Mặt nạ tóc Cocoon cung cấp Keratin và độ ẩm dồi dào, tái tạo cấu trúc sợi tóc bị hư tổn do hóa chất, nhiệt độ, mang lại mái tóc bóng khỏe, bồng bềnh.",
    howToUse: "Thoa đều kem ủ lên tóc ẩm sau khi gội, quấn khăn ủ trong 5-10 phút rồi xả sạch với nước.",
    segment: "Trung cấp"
  },
  {
    name: "Nước Hoa Nữ Chanel Coco Mademoiselle Intense EDP 50ml",
    slug: "nuoc-hoa-nu-chanel-coco-mademoiselle-intense-edp-50ml",
    brand: "Chanel",
    categorySlug: "fragrance",
    price: 3600000,
    compareAtPrice: 3950000,
    image: "https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-hoa-nu-chanel-coco-mademoiselle-edp-50ml.html",
    volume: "50ml",
    skinType: "Mọi loại da",
    origin: "Pháp",
    ingredients: "Cồn, Tinh dầu hương cam, hoa hồng, hoắc hương, hương vani.",
    benefits: "Nước hoa Chanel Coco Mademoiselle mang phong cách sang trọng, thanh lịch và quyến rũ vượt thời gian.",
    howToUse: "Xịt trực tiếp lên các vùng da có mạch đập như cổ tay, sau gáy, ngực để hương thơm khuếch tán tốt nhất.",
    segment: "Cao cấp"
  },  {
    name: "Nước Hoa Hồng Klairs Không Mùi Dành Cho Da Nhạy Cảm 180ml",
    slug: "nuoc-hoa-hong-klairs-khong-mui-danh-cho-da-nhay-cam-180ml",
    brand: "Klairs",
    categorySlug: "toner",
    price: 215000,
    compareAtPrice: 320000,
    image: "https://luxiface.com/cdn/shop/files/Klairs-Supple-Preparation-Unscented-Toner-180ml-2.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-hoa-hong-klairs-khong-mui-180ml-78401.html",
    volume: "180ml",
    skinType: "Da nhạy cảm, da khô ráp, thiếu nước",
    origin: "Hàn Quốc",
    ingredients: "Sodium Hyaluronate, Centella Asiatica Extract, Beta-Glucan, Licorice Root Extract, Aloe Barbadensis Leaf Extract.",
    benefits: "Nước hoa hồng Klairs Supple Preparation Unscented Toner phiên bản không mùi dịu nhẹ, cấp ẩm sâu, cân bằng độ pH tự nhiên của da và làm dịu vùng da kích ứng hiệu quả.",
    howToUse: "Sau khi rửa mặt, thoa toner lên da và vỗ nhẹ cho thẩm thấu sâu, có thể apply nhiều lớp (method 7 skin).",
    segment: "Trung cấp"
  },
  {
    name: "Nước Hoa Hồng Peptide Dr.Pepti Centella Toner Phục Hồi Da 180ml",
    slug: "nuoc-hoa-hong-peptide-dr-pepti-centella-toner-phuc-hoi-da-180ml",
    brand: "Dr.Pepti",
    categorySlug: "toner",
    price: 265000,
    compareAtPrice: 380000,
    image: "https://product.hstatic.net/200000897695/product/310_a089c6774f9b44b89847bb1039b27416.png",
    sourceUrl: "https://thegioiskinfood.com/products/nuoc-hoa-hong-peptide-dr-pepti-centella-toner-phuc-hoi-da",
    volume: "180ml",
    skinType: "Mọi loại da, da lão hóa, da khô ráp",
    origin: "Hàn Quốc",
    ingredients: "Centella Asiatica Extract (63.5%), Palmitoyl Pentapeptide-4, Palmitoyl Tripeptide-5, Hyaluronic Acid, Niacinamide.",
    benefits: "Nước hoa hồng Dr.Pepti với hàm lượng chiết xuất rau má cao kết hợp cùng gốc Peptide quý giá giúp phục hồi màng bảo vệ da, căng bóng chống lão hóa và cấp ẩm sâu cho tế bào.",
    howToUse: "Đổ một lượng vừa đủ ra bông tẩy trang, nhẹ nhàng lau theo chiều kết cấu da, vỗ nhẹ cho tinh chất hấp thụ.",
    segment: "Trung cấp"
  },
  {
    name: "Nước Hoa Hồng Cocoon Chiết Xuất Hoa Hồng Hưng Yên Cấp Ẩm 140ml",
    slug: "nuoc-hoa-hong-cocoon-chiet-xuat-hoa-hong-hung-yen-cap-am-140ml",
    brand: "Cocoon",
    categorySlug: "toner",
    price: 175000,
    compareAtPrice: 220000,
    image: "https://images.unsplash.com/photo-1617897903246-719242758050?q=80&w=600&auto=format&fit=crop",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-hoa-hong-cocoon-cap-am-mem-da-140ml.html",
    volume: "140ml",
    skinType: "Da khô, da thiếu ẩm, sần sùi",
    origin: "Việt Nam",
    ingredients: "Nước cất hoa hồng hữu cơ Hưng Yên, Hyaluronic Acid, Niacinamide, Panthenol (B5).",
    benefits: "Nước hoa hồng hữu cơ Cocoon giúp cấp ẩm sâu tức thì cho da mềm mại, mịn màng, thu nhỏ lỗ chân lông và phục hồi vẻ rạng rỡ tự nhiên của da.",
    howToUse: "Lấy một lượng vừa đủ thoa đều lên da mặt sạch sau khi rửa mặt, massage nhẹ nhàng.",
    segment: "Bình dân"
  },
  {
    name: "Nước Thần Keo Ong Phục Hồi Da CNP Laboratory Propolis Treatment Essence 150ml",
    slug: "nuoc-than-keo-ong-phuc-hoi-da-cnp-laboratory-propolis-treatment-essence-150ml",
    brand: "CNP Laboratory",
    categorySlug: "toner",
    price: 549000,
    compareAtPrice: 880000,
    image: "https://sokoskins.shop/cdn/shop/files/1684294398971_4aca8eccde1541ad930016a184544276_800x_dd019597-2f76-4866-8c2a-002c06f99329_1200x1200.webp?v=1702959892",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-than-keo-ong-phuc-hoi-da-cnp-laboratory-150ml.html",
    volume: "150ml",
    skinType: "Mọi loại da, da nhạy cảm, da tổn thương cần phục hồi",
    origin: "Hàn Quốc",
    ingredients: "Propolis Extract (10%), Hyaluronic Acid, Beta-Glucan, Madecassoside, Panthenol.",
    benefits: "Nước thần keo ong CNP Laboratory giúp tăng cường năng lượng cho da khỏe mạnh, phục hồi màng bảo vệ, cấp ẩm sâu vượt trội mang lại làn da căng bóng mịn màng và tươi trẻ.",
    howToUse: "Sử dụng ở bước đầu tiên của routine dưỡng da sau khi rửa mặt sạch, thoa nhẹ và vỗ đều toàn mặt.",
    segment: "Cao cấp"
  },
  {
    name: "Nước Hoa Unisex Calvin Klein CK One EDT 100ml",
    slug: "nuoc-hoa-unisex-calvin-klein-ck-one-edt-100ml",
    brand: "Calvin Klein",
    categorySlug: "body-mist",
    price: 950000,
    compareAtPrice: 1200000,
    image: "https://orchard.vn/wp-content/uploads/2014/06/calvin-klein-ck-one_5-1.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-hoa-calvin-klein-ck-one-eau-de-toilette-100ml-1207.html",
    volume: "100ml",
    skinType: "Mọi loại da",
    origin: "Mỹ",
    ingredients: "Alcohol Denat, Fragrance, Water, Linalool, Limonene.",
    benefits: "Nước hoa CK One mang hương thơm tươi mát, nhẹ nhàng, tự nhiên và phóng khoáng, phù hợp cho cả nam lẫn nữ sử dụng hằng ngày.",
    howToUse: "Xịt trực tiếp lên cổ tay, sau gáy và quần áo.",
    segment: "Trung cấp"
  },
  {
    name: "Nước Hoa Nam Dior Sauvage EDP 100ml",
    slug: "nuoc-hoa-nam-dior-sauvage-edp-100ml",
    brand: "Dior",
    categorySlug: "perfume-men",
    price: 2950000,
    compareAtPrice: 3500000,
    image: "https://orchard.vn/wp-content/uploads/2018/04/dior-sauvage-edp_2.jpg",
    sourceUrl: "https://hasaki.vn/san-pham/nuoc-hoa-nam-dior-sauvage-eau-de-parfum-100ml-93043.html",
    volume: "100ml",
    skinType: "Mọi loại da",
    origin: "Pháp",
    ingredients: "Alcohol, Parfum (Fragrance), Aqua (Water), Limonene, Linalool.",
    benefits: "Dior Sauvage EDP mang hương thơm mạnh mẽ, lôi cuốn, nam tính và quyến rũ với sự kết hợp tinh tế của cam Bergamot, tiêu Tứ Xuyên và hương gỗ ấm áp.",
    howToUse: "Xịt trực tiếp lên các điểm mạch đập như cổ tay, cổ, sau tai.",
    segment: "Cao cấp"
  }
];

// Correct the price for Neutrogena
newProducts[7].price = 320000;

async function main() {
  const generatedPath = path.resolve(__dirname, "beauty-products.generated.json");
  const payload = JSON.parse(fs.readFileSync(generatedPath, "utf8")) as { products: SourceProduct[] };
  
  // Merge loaded products with our new custom ones
  const products = sanitizeProducts([...payload.products, ...newProducts]);

  // Dynamically update the original Skin1004 toner details to deduplicate and keep details clean
  const skinToner = products.find(p => p.slug === "nuoc-hoa-hong-skin1004-phuc-hoi-va-tai-tao-da-210ml");
  if (skinToner) {
    skinToner.name = "Nước Hoa Hồng Skin1004 Madagascar Centella Toning Toner 210ml";
    skinToner.price = 336000;
    skinToner.compareAtPrice = 515000;
    skinToner.image = "/product-images/nuoc-hoa-hong-skin1004-phuc-hoi-va-tai-tao-da-210ml.jpg";
    skinToner.ingredients = "Centella Asiatica Extract (84%), PHA (Gluconolactone), Niacinamide, Adenosine, Hyaluronic Acid.";
    skinToner.benefits = "Nước hoa hồng Skin1004 giúp làm dịu da nhạy cảm, kháng viêm, nhẹ nhàng tẩy tế bào chết hóa học cho da mịn màng, hỗ trợ dưỡng sáng và ngừa mụn hiệu quả.";
    skinToner.howToUse = "Thấm một lượng vừa đủ ra bông tẩy trang hoặc trực tiếp lên lòng bàn tay, thoa đều lên da sạch rồi vỗ nhẹ.";
  }

  // Translation mapping for English Cocoon products
  const translationMap: Record<string, { name: string; benefits: string; ingredients: string; howToUse: string }> = {
    "hung-yen-turmeric-face-mask-100ml": {
      name: "Mặt Nạ Nghệ Hưng Yên 100ml",
      benefits: "Mặt nạ nghệ Hưng Yên chứa tinh bột nghệ giàu Curcuminoids kết hợp với Vitamin B3 (Niacinamide) và chiết xuất yến mạch, giúp làm sáng da, mờ vết thâm, mang lại làn da sáng mịn và đều màu.",
      ingredients: "Tinh bột nghệ Hưng Yên, chiết xuất yến mạch, Vitamin B3 (Niacinamide), Curcuminoids.",
      howToUse: "Thoa một lượng đều lên da sạch, tránh vùng mắt, để từ 15-20 phút rồi rửa sạch với nước. Dùng 3-4 lần một tuần."
    },
    "dak-lak-coffee-body-scrub-200ml": {
      name: "Tẩy Tế Bào Chết Cơ Thể Cà Phê Đắk Lắk 200ml",
      benefits: "Sự kết hợp giữa hạt cà phê Đắk Lắk xay nhuyễn và bơ ca cao Tiền Giang giúp làm sạch tế bào chết cơ thể, mang lại làn da mềm mại, mịn màng và rạng rỡ.",
      ingredients: "Cà phê Đắk Lắk, bơ ca cao Tiền Giang, dầu hạt mắc-ca, dầu dừa.",
      howToUse: "Thoa một lượng vừa đủ lên da ướt. Mát-xa nhẹ nhàng từ cổ đến chân, sau đó tắm sạch lại với nước. Dùng 2-3 lần một tuần."
    },
    "dak-lak-coffee-facial-scrub-150ml": {
      name: "Tẩy Tế Bào Chết Da Mặt Cà Phê Đắk Lắk 150ml",
      benefits: "Hạt cà phê Đắk Lắk xay siêu mịn giàu caffeine kết hợp cùng bơ ca cao Tiền Giang và Vitamin E giúp nhẹ nhàng làm sạch tế bào chết trên da mặt, mang lại làn da tươi mới, mịn màng và mềm mại.",
      ingredients: "Cà phê Đắk Lắk xay mịn, bơ ca cao Tiền Giang, dầu hoa rum, Vitamin E.",
      howToUse: "Thoa một lượng vừa đủ lên da mặt ướt, mát-xa nhẹ nhàng tránh vùng mắt, sau đó rửa sạch với nước. Dùng 2-3 lần một tuần."
    },
    "dak-lak-coffee-exfoliates-dead-skin-600ml": {
      name: "Tẩy Tế Bào Chết Cơ Thể Cà Phê Đắk Lắk Cỡ Lớn 600ml",
      benefits: "Hạt cà phê Đắk Lắk nguyên chất kết hợp với bơ ca cao Tiền Giang giúp làm sạch tế bào chết cơ thể một cách hiệu quả, làm đều màu da, mang lại làn da mềm mại, mịn màng và tràn đầy năng lượng.",
      ingredients: "Cà phê Đắk Lắk, bơ ca cao Tiền Giang, glycerin, Vitamin E.",
      howToUse: "Thoa một lượng vừa đủ lên da ướt, mát-xa nhẹ nhàng và rửa sạch với nước. Dùng 2-3 lần một tuần."
    },
    "dak-lak-coffee-lip-scrub-5g": {
      name: "Tẩy Tế Bào Chết Môi Cà Phê Đắk Lắk 5g",
      benefits: "Sự kết hợp giữa hạt cà phê Đắk Lắk xay mịn cùng bơ hạt mỡ và dầu mắc ca giúp nhẹ nhàng làm sạch tế bào chết trên môi, mang lại đôi môi mềm mịn, hồng hào và căng mọng.",
      ingredients: "Cà phê Đắk Lắk xay mịn, bơ hạt mỡ, dầu hạt mắc-ca.",
      howToUse: "Thoa một lượng nhỏ lên môi, mát-xa nhẹ nhàng trong 30 giây rồi lau sạch bằng khăn ẩm hoặc rửa lại với nước."
    },
    "winter-melon-facial-cleanser-140ml": {
      name: "Gel Rửa Mặt Bí Đao 140ml",
      benefits: "Với thành phần gồm bí đao, rau má và tinh dầu tràm trà, bổ sung thêm Vitamin B3, B5 và Betaine, gel rửa mặt bí đao giúp làm sạch sâu bụi bẩn, dầu thừa, giảm mụn ẩn và duy trì độ ẩm tự nhiên cho da.",
      ingredients: "Chiết xuất bí đao, rau má, tinh dầu tràm trà, Vitamin B3 (Niacinamide), Vitamin B5.",
      howToUse: "Lấy một lượng vừa đủ xoa đều tạo bọt, mát-xa nhẹ nhàng lên da mặt ướt, sau đó rửa sạch với nước."
    },
    "winter-melon-facial-cleanser-50ml": {
      name: "Gel Rửa Mặt Bí Đao 50ml",
      benefits: "Công thức với bí đao, rau má, tràm trà bổ sung Vitamin B3, B5 và Betaine. Gel bí đao có độ pH lý tưởng 5.5 giúp làm sạch sâu bụi bẩn và dầu thừa, hỗ trợ giảm mụn ẩn mà vẫn giữ ẩm tự nhiên cho da.",
      ingredients: "Chiết xuất bí đao, rau má, tinh dầu tràm trà, Vitamin B3, B5.",
      howToUse: "Lấy một lượng vừa đủ tạo bọt, mát-xa nhẹ nhàng lên mặt và rửa sạch lại với nước."
    },
    "hung-yen-turmeric-serum-c10-30ml": {
      name: "Tinh Chất Nghệ Hưng Yên C10 30ml",
      benefits: "Tinh chất nghệ Hưng Yên chứa dầu nghệ giàu turmerone kết hợp với 10% Vitamin C, 4% Vitamin B3 và 2% NAG giúp chống oxy hóa mạnh mẽ, làm sáng da, mờ thâm mụn và cải thiện làn da xỉn màu.",
      ingredients: "10% Vitamin C (3-O-Ethyl Ascorbic Acid), 4% Vitamin B3 (Niacinamide), 2% NAG, dầu nghệ Hưng Yên.",
      howToUse: "Lấy 4-6 giọt tinh chất thoa đều lên da sạch vùng mặt và cổ, mát-xa nhẹ nhàng. Sử dụng sáng và tối."
    },
    "pomelo-hair-tonic-310ml": {
      name: "Nước Dưỡng Tóc Tinh Dầu Bưởi 310ml",
      benefits: "Chiết xuất từ tinh dầu vỏ bưởi truyền thống kết hợp với Vitamin B5 và hoạt chất dưỡng ẩm Xylishine giúp giảm gãy rụng tóc, kích thích mọc tóc nhanh, mang lại mái tóc dày, đen và bóng mượt.",
      ingredients: "Tinh dầu vỏ bưởi nguyên chất, Vitamin B5, hoạt chất dưỡng ẩm Xylishine.",
      howToUse: "Lắc đều trước khi sử dụng. Xịt trực tiếp lên da đầu ở những vùng tóc thưa, mát-xa nhẹ nhàng bằng đầu ngón tay. Dùng trên tóc khô và sạch."
    },
    "grapefruit-conditioner-310ml": {
      name: "Dầu Xả Bưởi Phục Hồi Tóc 310ml",
      benefits: "Sự kết hợp hoàn hảo giữa tinh dầu bưởi truyền thống, Vitamin B5 và hoạt chất dưỡng ẩm Xylishine giúp nuôi dưỡng sâu, giảm rụng tóc và làm mềm từng sợi tóc, mang lại mái tóc suôn mượt và nhẹ nhàng.",
      ingredients: "Tinh dầu bưởi, Xylishine, Vitamin B5 (D-panthenol), các axit amin.",
      howToUse: "Sau khi gội đầu, thoa dầu xả lên tóc ướt từ thân đến ngọn, mát-xa nhẹ nhàng trong 1-3 phút rồi xả sạch lại với nước."
    },
    "rose-bi-phase-micellar-water-140ml": {
      name: "Nước Tẩy Trang Hoa Hồng Hai Pha 140ml",
      benefits: "Công thức hai pha cân bằng giữa nước cất hoa hồng hữu cơ, Vitamin B5 và Astaxanthin giúp làm sạch sâu lớp trang điểm lâu trôi chỉ trong một bước, đồng thời dưỡng ẩm, làm mềm và làm dịu làn da.",
      ingredients: "Nước cất hoa hồng hữu cơ, Vitamin B5, Astaxanthin, chất làm sạch micellar.",
      howToUse: "Lắc đều chai trước khi dùng. Thấm đều lên bông tẩy trang và nhẹ nhàng lau sạch vùng mặt, mắt và môi."
    },
    "hung-yen-turmeric-face-mist-130ml": {
      name: "Nước Xịt Dưỡng Nghệ Hưng Yên 130ml",
      benefits: "Tia sương mịn chứa chiết xuất nghệ Hưng Yên, muối khoáng, SOD enzyme, EGCG và các axit amin giúp cấp ẩm tức thì, làm sáng da, chống oxy hóa mạnh mẽ và bảo vệ da trước các tác nhân gây hại từ môi trường.",
      ingredients: "Chiết xuất nghệ Hưng Yên, muối khoáng, enzyme SOD, EGCG, axit amin.",
      howToUse: "Nhắm mắt và xịt đều lên mặt từ khoảng cách 15-20cm. Dùng bất cứ khi nào da cần cấp ẩm hoặc dùng trước và sau khi trang điểm."
    },
    "rose-aqua-gel-cream-30ml": {
      name: "Thạch Hoa Hồng Cấp Ẩm 30ml",
      benefits: "Với kết cấu dạng thạch mọng nước, thạch hoa hồng kết hợp nước cất hoa hồng hữu cơ cùng Pentavitin, axit amin và HA giúp cấp ẩm suốt 24 giờ, mang lại làn da căng mọng, mềm mại và mịn màng.",
      ingredients: "Nước cất hoa hồng hữu cơ, Pentavitin, các axit amin, Hyaluronic Acid (HA).",
      howToUse: "Thoa một lượng vừa đủ lên da mặt sạch, vỗ nhẹ để dưỡng chất thẩm thấu hoàn toàn. Sử dụng sáng và tối."
    },
    "rose-serum-30ml": {
      name: "Tinh Chất Hoa Hồng Cấp Ẩm Chuyên Sâu 30ml",
      benefits: "Tinh chất hoa hồng mọng nước nhanh chóng thẩm thấu sâu vào các tầng da, giúp cấp ẩm chuyên sâu, phục hồi làn da mất nước, mang lại vẻ rạng rỡ, căng mọng và mịn màng.",
      ingredients: "Nước cất hoa hồng hữu cơ, chiết xuất hoa hồng, 5% Vitamin B5, 5% Betaine, 5% Urea.",
      howToUse: "Lấy 4-6 giọt tinh chất thoa đều lên da sạch vùng mặt và cổ, mát-xa nhẹ nhàng. Sử dụng sáng và tối."
    },
    "rose-facial-cleanser-140ml": {
      name: "Sữa Rửa Mặt Hoa Hồng Cấp Ẩm 140ml",
      benefits: "Công thức dịu nhẹ không chứa sulfate giúp nhẹ nhàng loại bỏ bụi bẩn và tạp chất hàng ngày mà không làm mất đi độ ẩm tự nhiên của da, để lại làn da ẩm mượt, mềm mại sau khi sử dụng.",
      ingredients: "Nước cất hoa hồng hữu cơ, Betaine, Allantoin.",
      howToUse: "Tạo bọt với lượng gel vừa đủ, mát-xa nhẹ nhàng lên mặt ướt rồi rửa sạch lại với nước."
    },
    "hung-yen-turmeric-toner-140ml": {
      name: "Nước Nghệ Hưng Yên Sáng Da 140ml",
      benefits: "Chiết xuất từ nghệ Hưng Yên kết hợp cùng 5% AHA và betaine giúp cấp ẩm sâu, làm sạch tế bào chết nhẹ nhàng, cải thiện tình trạng da xỉn màu và mang lại làn da sáng mịn, đều màu.",
      ingredients: "Chiết xuất nghệ Hưng Yên, 5% AHA, Betaine.",
      howToUse: "Sau khi rửa mặt, thấm một lượng vừa đủ ra bông tẩy trang rồi thoa đều lên mặt từ trong ra ngoài."
    },
    "pomelo-shampoo-310ml": {
      name: "Dầu Gội Bưởi Ngăn Rụng Tóc 310ml",
      benefits: "Dầu gội bưởi với tinh dầu vỏ bưởi Việt Nam truyền thống kết hợp cùng Vitamin B5 và hoạt chất Xylishine giúp làm sạch tóc và da đầu hiệu quả, giảm gãy rụng, nuôi dưỡng tóc chắc khỏe và kích thích mọc tóc.",
      ingredients: "Tinh dầu bưởi, Vitamin B5, Xylishine, các axit amin.",
      howToUse: "Thoa dầu gội lên tóc ướt, xoa bóp nhẹ nhàng để tạo bọt từ chân tóc đến ngọn, sau đó xả sạch lại với nước."
    }
  };

  // Translate English products to Vietnamese in-memory
  const translatedProducts = products.map((item) => {
    const translation = translationMap[item.slug];
    if (translation) {
      return {
        ...item,
        name: translation.name,
        benefits: translation.benefits,
        ingredients: translation.ingredients,
        howToUse: translation.howToUse,
      };
    }
    return item;
  });

  validateProducts(translatedProducts);

  console.log(`Seeding Lumi Beauty with ${translatedProducts.length} source-backed products (consolidating into variants)...`);
  await clearCatalog();

  const categoriesBySlug = new Map<string, { id: bigint }>();
  for (let i = 0; i < parentCategories.length; i++) {
    const cat = parentCategories[i]!;
    const created = await prisma.category.create({
      data: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: i + 1,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    categoriesBySlug.set(cat.slug, created);
  }

  for (let i = 0; i < childCategories.length; i++) {
    const cat = childCategories[i]!;
    const parent = categoriesBySlug.get(cat.parent);
    if (!parent) continue;
    const created = await prisma.category.create({
      data: {
        parentId: parent.id,
        name: cat.name,
        slug: cat.slug,
        description: `Danh mục ${cat.name.toLowerCase()} chính hãng tại Lumi Beauty.`,
        sortOrder: i + 1,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    categoriesBySlug.set(cat.slug, created);
  }

  const tagBySlug = new Map<string, { id: bigint }>();
  for (const tag of ["Bình dân", "Trung cấp", "Cao cấp", "Chính hãng", "Có nguồn kiểm chứng"]) {
    const created = await prisma.tag.create({
      data: {
        name: tag,
        slug: tag.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
        description: `Nhóm sản phẩm ${tag.toLowerCase()}.`,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    tagBySlug.set(created.slug, created);
  }

  // Grouping logic for size consolidation into variants
  const volRegex = /\s+(?:Mini\s+)?(?:\d+(?:\.\d+)?\s*(?:ml|g|miếng|cái|ô|mieng|cai|o|cặp|cap|ml\sx\s\d+|g\sx\s\d+))(?:\s*\(.*\))?$/i;

  function slugify(text: string) {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  type GroupedProduct = {
    baseName: string;
    brand: string;
    categorySlug: string;
    skinType: string;
    origin: string;
    ingredients: string;
    benefits: string;
    howToUse: string;
    segment: string;
    items: SourceProduct[];
  };

  const productGroups = new Map<string, GroupedProduct>();

  for (const item of translatedProducts) {
    const { brand } = classifyProductByName(item.name, item.brand, item.categorySlug);
    const baseName = item.name.replace(volRegex, "").trim();
    const groupKey = `${brand.toLowerCase()}::${baseName.toLowerCase()}`;

    if (!productGroups.has(groupKey)) {
      productGroups.set(groupKey, {
        baseName,
        brand,
        categorySlug: item.categorySlug,
        skinType: item.skinType || "Mọi loại da",
        origin: item.origin || "Theo nguồn sản phẩm",
        ingredients: item.ingredients,
        benefits: item.benefits,
        howToUse: item.howToUse,
        segment: item.segment,
        items: []
      });
    }

    productGroups.get(groupKey)!.items.push({ ...item, brand });
  }

  let productCount = 0;
  for (const group of productGroups.values()) {
    const { brand, childSlug, parentSlugs } = classifyProductByName(group.items[0]!.name, group.brand, group.categorySlug);
    const primary = categoriesBySlug.get(childSlug) ?? categoriesBySlug.get(parentSlugs[0] ?? "skincare");
    if (!primary) throw new Error(`Missing category for ${group.baseName}`);

    const mainSlug = slugify(group.baseName) + "-" + slugify(group.brand);

    const prices = group.items.map(i => i.price);
    const comparePrices = group.items.map(i => i.compareAtPrice);
    const priceMin = Math.min(...prices);
    const priceMax = Math.max(...prices);
    const compareAtPriceMin = Math.min(...comparePrices);
    const compareAtPriceMax = Math.max(...comparePrices);

    const product = await prisma.product.create({
      data: {
        primaryCategoryId: primary.id,
        type: group.items.length > 1 ? "variable" : "simple",
        status: "published",
        name: group.baseName,
        slug: mainSlug,
        excerpt: group.benefits.slice(0, 280),
        description: descriptionHtml({ ...group.items[0]!, brand: group.brand }),
        currency: "VND",
        priceMin: BigInt(priceMin),
        priceMax: BigInt(priceMax),
        compareAtPriceMin: BigInt(compareAtPriceMin),
        compareAtPriceMax: BigInt(compareAtPriceMax),
        stockStatus: "instock",
        isActive: true,
        isFeatured: productCount < 24 || group.segment === "Cao cấp",
        publishedAt: new Date(Date.now() - productCount * 3600_000),
        meta: {
          brand: group.brand,
          volume: group.items[0]!.volume,
          skinType: group.skinType || "Mọi loại da",
          origin: group.origin || "Theo nguồn sản phẩm",
          ingredients: group.ingredients,
          benefits: group.benefits,
          howToUse: group.howToUse,
          sourceUrl: group.items[0]!.sourceUrl,
          segment: group.segment,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    // Sort variants by price/volume and deduplicate by volume title
    const sortedItems = [...group.items].sort((a, b) => a.price - b.price);
    const seenVolumes = new Set<string>();
    let variantIndex = 0;

    for (const item of sortedItems) {
      const volTitle = item.volume || "Full size";
      if (seenVolumes.has(volTitle.toLowerCase())) continue;
      seenVolumes.add(volTitle.toLowerCase());

      await prisma.productVariant.create({
        data: {
          productId: product.id,
          title: volTitle,
          optionValues: { dung_tich: volTitle, phan_khuc: item.segment },
          price: BigInt(item.price),
          compareAtPrice: BigInt(item.compareAtPrice),
          stockQuantity: Math.floor(Math.random() * 80) + 20,
          stockStatus: "instock",
          isDefault: variantIndex === 0,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
      variantIndex++;
    }

    const uniqueImages = [...new Set(group.items.map(i => i.image))];
    for (let idx = 0; idx < uniqueImages.length; idx++) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          path: uniqueImages[idx]!,
          alt: `${product.name} - ${idx + 1}`,
          isPrimary: idx === 0,
          sortOrder: idx,
          disk: "external",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
    }

    for (const slug of [...new Set([...parentSlugs, childSlug])]) {
      const cat = categoriesBySlug.get(slug);
      if (!cat) continue;
      await prisma.categoryProduct.create({
        data: {
          categoryId: cat.id,
          productId: product.id,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      }).catch(() => undefined);
    }

    const segmentSlug = group.segment.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    for (const slug of [segmentSlug, "chinh-hang", "co-nguon-kiem-chung"]) {
      const tag = tagBySlug.get(slug);
      if (tag) {
        await prisma.productTag.create({
          data: { productId: product.id, tagId: tag.id, createdAt: new Date(), updatedAt: new Date() },
        }).catch(() => undefined);
      }
    }

    productCount++;
  }

  await prisma.banner.createMany({
    data: [
      {
        title: "Lumi Beauty - Da sáng khỏe mỗi ngày",
        subtitle: "Serum, kem chống nắng và routine chăm sóc da chính hãng",
        image: "/images/images_1.jpg",
        link: "/shop?category=serum",
        ctaText: "Khám phá skincare",
        location: "hero",
        sortOrder: 1,
        isActive: true,
      },
      {
        title: "Trang điểm mềm mịn, chuẩn tone",
        subtitle: "Son, cushion, phấn má và mascara từ Maybelline, 3CE, Laneige",
        image: products.find((p) => p.categorySlug === "lipstick")?.image ?? products[0]!.image,
        link: "/shop?category=lipstick",
        ctaText: "Mua makeup",
        location: "hero",
        sortOrder: 2,
        isActive: true,
      },
      {
        title: "Mỹ phẩm thiên nhiên Cocoon",
        subtitle: "Thành phần thực vật Việt Nam, thuần chay và lành tính",
        image: products.find((p) => p.brand === "Cocoon")?.image ?? products[0]!.image,
        link: "/shop?category=skincare",
        ctaText: "Xem Cocoon",
        location: "hero",
        sortOrder: 3,
        isActive: true,
      },
      {
        title: "Ưu đãi mỹ phẩm chính hãng",
        subtitle: "Giảm giá cho routine skincare và makeup yêu thích",
        image: products.find((p) => p.segment === "Bình dân")?.image ?? products[0]!.image,
        link: "/shop",
        ctaText: "Mua ngay",
        location: "promo",
        sortOrder: 1,
        isActive: true,
      },
    ],
  });

  await prisma.setting.createMany({
    data: [
      { groupName: "general", key: "store_name", type: "string", value: "Lumi Beauty", isPublic: true },
      { groupName: "general", key: "store_tagline", type: "string", value: "Mỹ phẩm chính hãng cho làn da Việt", isPublic: true },
      { groupName: "general", key: "currency", type: "string", value: "VND", isPublic: true },
      { groupName: "general", key: "currency_symbol", type: "string", value: "₫", isPublic: true },
      { groupName: "general", key: "currency_locale", type: "string", value: "vi-VN", isPublic: true },
      { groupName: "shop", key: "per_page", type: "number", value: "16", isPublic: true },
      { groupName: "contact", key: "email", type: "string", value: "hello@lumibeauty.vn", isPublic: true },
      { groupName: "contact", key: "phone", type: "string", value: "1900 6868", isPublic: true },
      { groupName: "contact", key: "address", type: "string", value: "72 Lê Thánh Tôn, Quận 1, TP. Hồ Chí Minh", isPublic: true },
      { groupName: "social", key: "instagram", type: "string", value: "https://instagram.com/lumibeauty.vn", isPublic: true },
      { groupName: "social", key: "facebook", type: "string", value: "https://facebook.com/lumibeautyvn", isPublic: true },
    ],
  });

  await prisma.coupon.createMany({
    data: [
      { code: "LUMI10", name: "Giảm 10% đơn đầu tiên", description: "Áp dụng cho mỹ phẩm chính hãng.", type: "percent", value: BigInt(1000), minSubtotal: BigInt(200000), maxDiscount: BigInt(200000), isActive: true },
      { code: "MAKEUP20", name: "Giảm 20% makeup", description: "Dành cho son, nền, má, mắt.", type: "percent", value: BigInt(2000), minSubtotal: BigInt(500000), maxDiscount: BigInt(300000), isActive: true },
      { code: "SKINCARE15", name: "Giảm 15% skincare", description: "Dành cho serum, dưỡng ẩm, chống nắng.", type: "percent", value: BigInt(1500), minSubtotal: BigInt(400000), maxDiscount: BigInt(250000), isActive: true },
      { code: "FREESHIP", name: "Miễn phí vận chuyển", description: "Áp dụng cho đơn từ 300.000đ.", type: "fixed", value: BigInt(50000), minSubtotal: BigInt(300000), isActive: true },
    ],
  });

  console.log(`Seed completed: ${productCount} products, ${parentCategories.length} parent categories, ${childCategories.length} child categories.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
