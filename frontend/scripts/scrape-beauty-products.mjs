import fs from "node:fs/promises";
import sharp from "sharp";

const brandPages = [
  "https://hasaki.vn/thuong-hieu/skin1004.html",
  "https://hasaki.vn/thuong-hieu/la-roche-posay.html",
  "https://hasaki.vn/thuong-hieu/bioderma.html",
  "https://hasaki.vn/thuong-hieu/vichy.html",
  "https://hasaki.vn/thuong-hieu/simple.html",
  "https://hasaki.vn/thuong-hieu/hada-labo.html",
  "https://hasaki.vn/thuong-hieu/senka.html",
  "https://hasaki.vn/thuong-hieu/nivea.html",
  "https://hasaki.vn/thuong-hieu/maybelline.html",
  "https://hasaki.vn/thuong-hieu/loreal-paris.html",
  "https://hasaki.vn/thuong-hieu/innisfree.html",
  "https://hasaki.vn/thuong-hieu/laneige.html",
  "https://hasaki.vn/thuong-hieu/esteelauder.html",
  "https://hasaki.vn/thuong-hieu/kiehl-s.html",
  "https://hasaki.vn/thuong-hieu/shiseido.html",
  "https://hasaki.vn/thuong-hieu/lancome.html",
  "https://hasaki.vn/thuong-hieu/mac.html",
  "https://hasaki.vn/thuong-hieu/3ce.html",
  "https://hasaki.vn/thuong-hieu/romand.html",
  "https://hasaki.vn/thuong-hieu/benefit.html",
];

const priorityBrandPages = [
  "https://hasaki.vn/thuong-hieu/maybelline.html",
  "https://hasaki.vn/thuong-hieu/innisfree.html",
  "https://hasaki.vn/thuong-hieu/laneige.html",
  "https://hasaki.vn/thuong-hieu/3ce.html",
  "https://hasaki.vn/thuong-hieu/judydoll.html",
  "https://hasaki.vn/thuong-hieu/silkygirl.html",
  "https://hasaki.vn/thuong-hieu/garnier.html",
  "https://hasaki.vn/thuong-hieu/some-by-mi.html",
];

const cocoonUrls = [
  "https://www.cocoonvietnam.com/en/products/tinh-chat-xit-duong-sen-hau-giang-200ml",
  "https://www.cocoonvietnam.com/en/products/mat-na-nghe-hung-yen-100ml",
  "https://www.cocoonvietnam.com/en/products/nuoc-tay-trang-bi-dao-500ml",
  "https://www.cocoonvietnam.com/en/products/ca-phe-dak-lak-lam-sach-da-chet-co-the-200ml",
  "https://www.cocoonvietnam.com/en/products/ca-phe-dak-lak-lam-sach-da-chet-mat-150ml",
  "https://www.cocoonvietnam.com/en/products/ca-phe-dak-lak-lam-sach-da-chet-600ml",
  "https://www.cocoonvietnam.com/en/products/ca-phe-dak-lak-lam-sach-da-chet-moi-5g",
  "https://www.cocoonvietnam.com/en/products/gel-bi-dao-rua-mat-140ml",
  "https://www.cocoonvietnam.com/en/products/gel-bi-dao-rua-mat-50ml",
  "https://www.cocoonvietnam.com/en/products/tinh-chat-nghe-hung-yen-30ml",
  "https://www.cocoonvietnam.com/en/products/nuoc-duong-toc-tinh-dau-buoi-310ml",
  "https://www.cocoonvietnam.com/en/products/dau-xa-buoi-50ml",
  "https://www.cocoonvietnam.com/en/products/nuoc-tay-trang-hoa-hong-140ml-1",
  "https://www.cocoonvietnam.com/en/products/xit-khoang-nghe-hung-yen-130ml",
  "https://www.cocoonvietnam.com/en/products/thach-hoa-hong-duong-am-30ml",
  "https://www.cocoonvietnam.com/en/products/tinh-chat-hoa-hong-30ml",
  "https://www.cocoonvietnam.com/en/products/gel-rua-mat-hoa-hong-140ml",
  "https://www.cocoonvietnam.com/en/products/nuoc-nghe-hung-yen-140ml",
  "https://www.cocoonvietnam.com/en/products/dau-goi-buoi-310ml",
];

const headers = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36",
};

function cleanText(value = "") {
  return value
    .replace(/\\u003C[^>]+\\u003E/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#x27;|&amp;/g, (m) =>
      m === "&amp;" ? "&" : m === "&#x27;" ? "'" : " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function extractHasakiLinks(html) {
  return unique(
    [...html.matchAll(/san-pham\/[^\\/"']+?\.html\/?/g)].map(
      (m) => `https://hasaki.vn/${m[0].replace(/\/$/, "")}`,
    ),
  );
}

function extractJsonString(html, key) {
  const re = new RegExp(`"${key}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`, "i");
  const raw = html.match(re)?.[1];
  if (!raw) return "";
  try {
    return JSON.parse(`"${raw}"`);
  } catch {
    return raw.replace(/\\"/g, '"');
  }
}

function extractPrice(html) {
  const sale =
    html.match(/([0-9.]+)\s*₫\(Đã bao gồm VAT\)/)?.[1] ||
    html.match(/"price"\s*:\s*"?([0-9.]+)"?/)?.[1] ||
    html.match(/([0-9.]+)\s*₫/)?.[1];
  return sale ? Number(sale.replace(/\D/g, "")) : 0;
}

function isBadImage(url) {
  return /(?:og-image-auto|promotions-auto|facebook-dynamic|special-deal|banner|logo|slogan|icon)/i.test(url);
}

function chooseCatalogImage(html) {
  const images = unique(
    [...html.matchAll(/https?:[^"'<>\\ ]+\.(?:jpg|jpeg|png|webp|avif)[^"'<>\\ ]*/gi)].map(
      (m) => m[0].replace(/\\+$/, ""),
    ),
  );
  const clean =
    images.find((url) => /media\.hcdn\.vn\/catalog\/product\//i.test(url) && !isBadImage(url)) ||
    images.find((url) => /media\.hasaki\.vn\/catalog\/product\//i.test(url) && !isBadImage(url));
  if (clean) return { image: clean, needsCrop: false };
  const fallback =
    images.find((url) => /media\.hcdn\.vn\/catalog\/product\//i.test(url) && isBadImage(url)) ||
    images.find((url) => /media\.hasaki\.vn\/catalog\/product\//i.test(url) && isBadImage(url));
  return { image: fallback || "", needsCrop: Boolean(fallback) };
}

async function makeLocalPackshot(sourceImage, slug) {
  const outDir = "public/product-images";
  await fs.mkdir(outDir, { recursive: true });
  const outPath = `${outDir}/${slug}.jpg`;
  const publicPath = `/product-images/${slug}.jpg`;
  const res = await fetch(sourceImage, { headers });
  if (!res.ok) throw new Error(`image ${res.status} ${sourceImage}`);
  const input = Buffer.from(await res.arrayBuffer());
  const img = sharp(input);
  const meta = await img.metadata();
  const width = meta.width || 1200;
  const height = meta.height || 1200;

  const cropWidth = width > height ? Math.max(1, Math.floor(width * 0.52)) : width;
  await sharp(input)
    .extract({ left: 0, top: 0, width: cropWidth, height })
    .resize(900, 1100, { fit: "contain", background: "#ffffff" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(outPath);
  return publicPath;
}

function inferCategory(name) {
  const n = name.toLowerCase();
  if (/son|lip|môi|lipstick|tint|gloss|balm/.test(n)) return "lipstick";
  if (/mascara|mi\b/.test(n)) return "mascara";
  if (/kẻ mắt|eyeliner/.test(n)) return "eye-liner";
  if (/mày|brow/.test(n)) return "eyebrow";
  if (/phấn mắt|palette|eyeshadow/.test(n)) return "eyeshadow";
  if (/má hồng|blush/.test(n)) return "blush";
  if (/phấn phủ|powder/.test(n)) return "powder";
  if (/cushion|kem nền|foundation|bb cream|cc cream/.test(n)) return "foundation";
  if (/chống nắng|sunscreen|sun serum|spf/.test(n)) return "sunscreen";
  if (/tẩy trang|micellar|cleansing oil|cleansing balm/.test(n)) return "makeup-remover";
  if (/sữa rửa mặt|cleanser|gel rửa mặt/.test(n)) return "cleanser";
  if (/toner|nước hoa hồng|balancing water/.test(n)) return "toner";
  if (/serum|tinh chất|ampoule|essence/.test(n)) return "serum-essence";
  if (/kem dưỡng|cream|moisturizer|gel cream/.test(n)) return "moisturizer";
  if (/mặt nạ|mask/.test(n)) return "mask";
  if (/dầu gội|dầu xả|tóc|shampoo|conditioner|hair/.test(n)) return "hair-care";
  if (/nước hoa|fragrance|perfume/.test(n)) return "fragrance";
  return "skincare";
}

function inferBrand(name, sourceUrl) {
  const brands = [
    "La Roche-Posay",
    "Skin1004",
    "Bioderma",
    "Vichy",
    "Simple",
    "Hada Labo",
    "Senka",
    "Nivea",
    "Maybelline",
    "L'Oréal Paris",
    "Innisfree",
    "Laneige",
    "Estée Lauder",
    "Kiehl's",
    "Shiseido",
    "Lancôme",
    "MAC",
    "3CE",
    "Romand",
    "Benefit",
    "Cocoon",
  ];
  const haystack = `${name} ${sourceUrl}`.toLowerCase();
  return brands.find((b) => haystack.includes(b.toLowerCase().replace("é", "e"))) || "Lumi Beauty";
}

function inferVolume(name) {
  return name.match(/\b\d+(?:\.\d+)?\s*(?:ml|g|gr|miếng|pcs?)\b/i)?.[0] || "";
}

function inferSegment(price) {
  if (price < 300000) return "Bình dân";
  if (price < 1000000) return "Trung cấp";
  return "Cao cấp";
}

async function fetchText(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

async function scrapeHasakiProduct(sourceUrl) {
  const html = await fetchText(sourceUrl);
  const title =
    cleanText(extractJsonString(html, "name")) ||
    cleanText(html.match(/<h1[^>]*>(.*?)<\/h1>/is)?.[1] || "");
  if (/combo|bộ sản phẩm|set /i.test(title)) return null;
  const selectedImage = chooseCatalogImage(html);
  let image = selectedImage.image;
  if (selectedImage.needsCrop && image) {
    image = await makeLocalPackshot(image, slugify(title));
  }
  const price = extractPrice(html);
  const description =
    cleanText(extractJsonString(html, "description")).slice(0, 700) ||
    "Sản phẩm mỹ phẩm chính hãng được chọn lọc cho routine làm đẹp hằng ngày.";
  const brand = inferBrand(title, sourceUrl);
  const categorySlug = inferCategory(title);
  const volume = inferVolume(title);
  const skinType =
    cleanText(html.match(/Loại da\s*(?:<\/[^>]+>|[^A-Za-zÀ-ỹ])+([^<"]{3,120})/i)?.[1] || "") ||
    (categorySlug === "hair-care" ? "Mọi loại tóc" : "Mọi loại da");
  const origin =
    cleanText(html.match(/(?:Xuất xứ thương hiệu|Nơi sản xuất)\s*(?:<\/[^>]+>|[^A-Za-zÀ-ỹ])+([^<"]{2,80})/i)?.[1] || "") ||
    "";
  const ingredients =
    cleanText(html.match(/Thành phần(?: sản phẩm)?(.{0,900})Hướng dẫn/is)?.[1] || "").slice(0, 420) ||
    "Xem chi tiết thành phần tại nguồn sản phẩm.";
  const howToUse =
    cleanText(html.match(/HDSD(.{0,700})(?:Thành phần|Đánh giá|Hỏi đáp)/is)?.[1] || "").slice(0, 320) ||
    "Sử dụng theo hướng dẫn trên bao bì sản phẩm.";
  if (!title || !image || !price) return null;
  return {
    name: title,
    slug: slugify(title),
    brand,
    categorySlug,
    price,
    compareAtPrice: Math.round(price * 1.18),
    image,
    sourceUrl,
    volume,
    skinType,
    origin,
    ingredients,
    benefits: description,
    howToUse,
    segment: inferSegment(price),
  };
}

async function scrapeCocoonProduct(sourceUrl) {
  const html = await fetchText(sourceUrl);
  const title =
    cleanText(html.match(/data-hid="title"[^>]+content="([^"]+)/i)?.[1] || "") ||
    cleanText(html.match(/<title[^>]*>([^<]+)/i)?.[1] || "");
  const image =
    html.match(/https:\/\/image\.cocoonvietnam\.com\/uploads\/[^"'<>\s]+?\.(?:png|jpg|jpeg|webp)/i)?.[0] || "";
  const description =
    cleanText(html.match(/data-hid="description"[^>]+content="([^"]+)/i)?.[1] || "").slice(0, 700);
  const priceText = cleanText(html.match(new RegExp(`${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*([0-9.]+)\\s*đ`, "i"))?.[1] || "");
  const price = Number(priceText.replace(/\D/g, "")) || Number(cleanText(html.match(/Add to cart\s*—\s*([0-9.]+)\s*Đ/i)?.[1] || "").replace(/\D/g, ""));
  const mainIngredients =
    cleanText(html.match(/Main ingredients\s*(.*?)\s*(?:Add to cart|Out of stock|Share)/is)?.[1] || "").slice(0, 420) ||
    "Xem chi tiết thành phần tại nguồn sản phẩm.";
  const skinType =
    cleanText(html.match(/Suitable for\s*(.*?)\s*Main ingredients/is)?.[1] || "") ||
    "Mọi loại da";
  const howToUse =
    cleanText(html.match(/How to use\s*(.*?)\s*(?:Amount|Texture|Note|Notice|Origin)/is)?.[1] || "").slice(0, 320) ||
    "Sử dụng theo hướng dẫn trên bao bì sản phẩm.";
  if (!title || !image || !price) return null;
  return {
    name: title,
    slug: slugify(title),
    brand: "Cocoon",
    categorySlug: inferCategory(title),
    price,
    compareAtPrice: Math.round(price * 1.12),
    image,
    sourceUrl,
    volume: inferVolume(title),
    skinType,
    origin: "Việt Nam",
    ingredients: mainIngredients,
    benefits: description || "Mỹ phẩm thuần chay Cocoon với thành phần thực vật Việt Nam.",
    howToUse,
    segment: inferSegment(price),
  };
}

async function main() {
  const links = new Set();
  const priorityLinks = new Set();
  for (const page of priorityBrandPages) {
    try {
      const html = await fetchText(page);
      for (const link of extractHasakiLinks(html)) priorityLinks.add(link);
      console.log(`priority ${page}: ${priorityLinks.size} total links`);
    } catch (error) {
      console.warn(`skip priority page ${page}: ${error.message}`);
    }
  }

  for (const page of brandPages) {
    try {
      const html = await fetchText(page);
      for (const link of extractHasakiLinks(html)) links.add(link);
      console.log(`brand ${page}: ${links.size} total links`);
    } catch (error) {
      console.warn(`skip brand page ${page}: ${error.message}`);
    }
  }

  const products = [];
  const seenSlug = new Set();
  for (const url of [...cocoonUrls, ...priorityLinks, ...links]) {
    if (products.length >= 360) break;
    try {
      const product = url.includes("cocoonvietnam.com")
        ? await scrapeCocoonProduct(url)
        : await scrapeHasakiProduct(url);
      if (!product || seenSlug.has(product.slug)) continue;
      seenSlug.add(product.slug);
      products.push(product);
      console.log(`ok ${products.length}: ${product.name}`);
    } catch (error) {
      console.warn(`skip product ${url}: ${error.message}`);
    }
  }

  const valid = products.filter(
    (p) =>
      p.name &&
      p.brand &&
      p.categorySlug &&
      p.price >= 50000 &&
      (p.image.startsWith("https://") || p.image.startsWith("/product-images/")) &&
      p.sourceUrl.startsWith("https://") &&
      p.ingredients &&
      p.benefits &&
      p.howToUse,
  );

  await fs.writeFile(
    "prisma/beauty-products.generated.json",
    JSON.stringify({ generatedAt: new Date().toISOString(), products: valid }, null, 2),
    "utf8",
  );
  console.log(`saved ${valid.length} valid products`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
