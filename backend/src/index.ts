import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import {
  getNavigationData,
  getNavCategoryTree,
  getShopPlpMetadata,
  getHomeData,
  getTrendingProducts,
  getCatalogData,
  getProductData,
  getPageData,
  getProductReviews,
  getPostsData,
  getPostData,
  getHeaderCounts,
  getCartData,
  getWishlistData,
  getAccountData,
  getOrderDetail,
  getAdminDashboardData,
} from "./services/storeService";
import { prisma } from "./lib/prisma";
import {
  isGeminiConfigured,
  analyzeUserIntent,
  searchProductsForRAG,
  searchCatalogByProductType,
  analyzeUploadedImage,
  generateChatResponse,
  analyzeSkinMultiAngle,
  skinTypeFromProfile,
  concernFromProfile
} from "./services/geminiService";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
  credentials: true
}));

// Soi da gửi tối đa 3 ảnh base64 -> cần giới hạn lớn hơn mặc định 100kb
app.use(express.json({ limit: "30mb" }));

// Custom JSON replacer to handle BigInt serialization
app.set("json replacer", (key: any, value: any) => {
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
});

// Chatbot categories definitions
const SKIN_TYPE_CATEGORIES: Record<string, string[]> = {
  "da dầu":      ["cleanser","makeup-remover-liquid","makeup-remover-oil","serum","toner","sunscreen","skincare"],
  "da khô":      ["moisturizer","mask","serum","skincare"],
  "da hỗn hợp":  ["cleanser","toner","serum","moisturizer","skincare"],
  "da nhạy cảm": ["moisturizer","mask","serum","skincare","sunscreen","cotton-pad"],
  "da thường":   ["skincare","serum","moisturizer","toner"],
};

const CONCERN_CATEGORIES: Record<string, string[]> = {
  "mụn":         ["cleanser","makeup-remover-liquid","serum","toner"],
  "nám thâm":    ["serum","skincare"],
  "lão hóa":     ["serum","moisturizer","skincare"],
  "khô ráp":     ["moisturizer","mask","serum"],
  "lỗ chân lông":["toner","cleanser","serum"],
  "chống nắng":  ["sunscreen"],
  "trang điểm":  ["lipstick","foundation","cushion","powder","blush","mascara","eyeshadow","eyebrow","eyeliner","concealer","color-corrector","contour","highlighter","primer","setting-spray"],
};

function parseBudget(msg: string): { min: number; max: number; label: string } {
  if (/cao cấp|xịn|luxury|premium|hàng hiệu|đắt tiền|không giới hạn|thoải mái/.test(msg))
    return { min: 500_000, max: 99_999_999, label: "cao cấp (trên 500K)" };
  if (/tầm trung|trung bình|vừa túi|vừa phải|không quá đắt|tầm tầm|phổ thông/.test(msg))
    return { min: 200_000, max: 500_000, label: "tầm trung (200K – 500K)" };
  if (/bình dân|rẻ|tiết kiệm|sinh viên|ít tiền|thấp|không đắt|giá tốt/.test(msg))
    return { min: 0, max: 250_000, label: "bình dân (dưới 250K)" };

  const above = msg.match(/trên\s*(\d+)\s*k/);
  if (above) {
    const n = parseInt(above[1]) * 1000;
    return { min: n, max: 99_999_999, label: `trên ${above[1]}K` };
  }
  const below = msg.match(/dưới\s*(\d+)\s*k/);
  if (below) {
    const n = parseInt(below[1]) * 1000;
    return { min: 0, max: n, label: `dưới ${below[1]}K` };
  }
  const around = msg.match(/(?:khoảng|tầm|từ)\s*(\d+)\s*k/);
  if (around) {
    const n = parseInt(around[1]) * 1000;
    return { min: Math.max(0, n - 100_000), max: n + 150_000, label: `khoảng ${around[1]}K` };
  }
  const bare = msg.match(/(\d{2,3})\s*k/);
  if (bare) {
    const n = parseInt(bare[1]) * 1000;
    return { min: Math.max(0, n - 80_000), max: n + 120_000, label: `khoảng ${bare[1]}K` };
  }
  return { min: 150_000, max: 450_000, label: "tầm trung" };
}

async function queryProducts(skinType: string, concern: string, minPrice: number, maxPrice: number) {
  const concernCats = CONCERN_CATEGORIES[concern] ?? [];
  const skinCats = SKIN_TYPE_CATEGORIES[skinType] ?? ["skincare"];
  const combined = concernCats.length ? [...new Set([...concernCats, ...skinCats])] : skinCats;

  let products = await prisma.product.findMany({
    where: {
      status: "published", stockStatus: "instock",
      priceMin: { gte: BigInt(minPrice), lte: BigInt(maxPrice) },
      OR: [
        { primaryCategory: { slug: { in: combined } } },
        { primaryCategory: { parent: { slug: { in: combined } } } }
      ]
    },
    include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
    orderBy: [{ isFeatured: "desc" }, { priceMin: "asc" }],
    take: 4,
  });

  if (!products.length) {
    products = await prisma.product.findMany({
      where: {
        status: "published", stockStatus: "instock",
        priceMin: {
          gte: BigInt(Math.max(0, Math.round(minPrice * 0.7))),
          lte: BigInt(Math.round(maxPrice * 1.3)),
        },
        OR: [
          { primaryCategory: { slug: { in: combined } } },
          { primaryCategory: { parent: { slug: { in: combined } } } }
        ]
      },
      include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
      orderBy: [{ isFeatured: "desc" }, { priceMin: "asc" }],
      take: 4,
    });
  }

  return products.map(p => {
    const price = Number(p.priceMin ?? 0);
    const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
    const discount = comparePrice && comparePrice > price
      ? Math.round((1 - price / comparePrice) * 100) : undefined;
    return { id: p.id.toString(), name: p.name, slug: p.slug, price, comparePrice, discount,
      category: p.primaryCategory?.name ?? "", image: p.images[0]?.path };
  });
}

async function searchSimilarProducts(keywords: string[]) {
  const products = await prisma.product.findMany({
    where: {
      status: "published", stockStatus: "instock",
      OR: keywords.map(kw => ({ name: { contains: kw, mode: "insensitive" as const } })),
    },
    include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
    orderBy: [{ isFeatured: "desc" }],
    take: 4,
  });
  return products.map(p => ({
    id: p.id.toString(), name: p.name, slug: p.slug,
    price: Number(p.priceMin ?? 0),
    comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
    category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
  }));
}

// REST Endpoints
app.get("/api/navigation", async (req, res) => {
  try {
    const data = await getNavigationData();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/navigation-tree", async (req, res) => {
  try {
    const data = await getNavCategoryTree();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/plp-metadata", async (req, res) => {
  try {
    const data = await getShopPlpMetadata();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/home", async (req, res) => {
  try {
    const data = await getHomeData();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/trending", async (req, res) => {
  try {
    const cat = req.query.category as string | undefined;
    const take = req.query.take ? parseInt(req.query.take as string) : 8;
    const data = await getTrendingProducts(cat, take);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/catalog", async (req, res) => {
  try {
    const {
      categorySlug,
      categorySlugs,
      tagSlug,
      query,
      page,
      sort,
      priceMin,
      priceMax,
      colors,
      sizes,
      brands,
      rating
    } = req.query;

    const input = {
      categorySlug: categorySlug as string | undefined,
      categorySlugs: categorySlugs ? (categorySlugs as string).split(",") : undefined,
      tagSlug: tagSlug as string | undefined,
      query: query as string | undefined,
      page: page ? parseInt(page as string) : undefined,
      sort: sort as string | undefined,
      priceMin: priceMin ? parseFloat(priceMin as string) : undefined,
      priceMax: priceMax ? parseFloat(priceMax as string) : undefined,
      colorTokens: colors ? (colors as string).split(",") : undefined,
      sizeTokens: sizes ? (sizes as string).split(",") : undefined,
      brands: brands ? (brands as string).split(",") : undefined,
      rating: rating ? parseFloat(rating as string) : undefined,
    };

    const data = await getCatalogData(input);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/product/:slug", async (req, res) => {
  try {
    const data = await getProductData(req.params.slug);
    if (!data) return res.status(404).json({ error: "Product not found" });
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/page/:slug", async (req, res) => {
  try {
    const data = await getPageData(req.params.slug);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/reviews/:productId", async (req, res) => {
  try {
    const data = await getProductReviews(BigInt(req.params.productId));
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/posts", async (req, res) => {
  try {
    const data = await getPostsData();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/post/:slug", async (req, res) => {
  try {
    const data = await getPostData(req.params.slug);
    if (!data) return res.status(404).json({ error: "Post not found" });
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/header-counts", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] ? BigInt(req.headers["x-user-id"] as string) : undefined;
    const guestToken = req.headers["x-guest-token"] as string | undefined;
    const data = await getHeaderCounts(userId, guestToken);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/cart", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] ? BigInt(req.headers["x-user-id"] as string) : undefined;
    const guestToken = req.headers["x-guest-token"] as string | undefined;
    const data = await getCartData(userId, guestToken);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/wishlist", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] ? BigInt(req.headers["x-user-id"] as string) : undefined;
    const guestToken = req.headers["x-guest-token"] as string | undefined;
    const data = await getWishlistData(userId, guestToken);
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/account/:userId", async (req, res) => {
  try {
    const data = await getAccountData(BigInt(req.params.userId));
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/order/:orderId", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] ? BigInt(req.headers["x-user-id"] as string) : undefined;
    if (!userId) return res.status(401).json({ error: "Unauthorized" });
    const data = await getOrderDetail(userId, BigInt(req.params.orderId));
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/admin/dashboard", async (req, res) => {
  try {
    const data = await getAdminDashboardData();
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

function cleanHtmlForChat(html: string): string {
  if (!html) return "";
  return html
    .replace(/<p>/gi, "")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<strong>/gi, "**")
    .replace(/<\/strong>/gi, "**")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "") // Strip any other tags
    .trim();
}

function extractSection(description: string, sectionHeader: string): string {
  if (!description) return "";
  const cleanText = description
    .replace(/<p>/gi, "")
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<strong>/gi, "")
    .replace(/<\/strong>/gi, "");
    
  const lines = cleanText.split("\n");
  for (const line of lines) {
    const lineClean = line.trim();
    if (lineClean.toLowerCase().includes(sectionHeader.toLowerCase())) {
      const extracted = lineClean.replace(new RegExp(`.*${sectionHeader}`, "i"), "").trim();
      return extracted.replace(/^[:\-\s\u2013\u2014]+/, "").trim();
    }
  }
  return "";
}

function getLegacyProductConsultationDetails(p: any) {
  const desc = p.description || "";
  const excerpt = p.excerpt || "";
  const meta = p.meta && typeof p.meta === "object" ? p.meta as Record<string, unknown> : {};
  
  let suitable = extractSection(desc, "Phù hợp");
  let ingredients = extractSection(desc, "Thành phần nổi bật") || extractSection(desc, "Thành phần");
  let usage = extractSection(desc, "Hướng dẫn sử dụng") || extractSection(desc, "Cách dùng") || extractSection(desc, "Sử dụng");
  
  if (!suitable) suitable = extractSection(excerpt, "Phù hợp");
  if (!ingredients) ingredients = extractSection(excerpt, "Thành phần nổi bật") || extractSection(excerpt, "Thành phần");
  if (!usage) usage = extractSection(excerpt, "Hướng dẫn sử dụng") || extractSection(excerpt, "Cách dùng") || extractSection(excerpt, "Sử dụng");
  
  if (!suitable) suitable = "Phù hợp với mọi loại da, đặc biệt là da nhạy cảm.";
  if (!ingredients) ingredients = "Chiết xuất thiên nhiên dịu nhẹ, lành tính cho da.";
  if (!usage) usage = "Thoa một lượng vừa đủ lên vùng da sạch, massage nhẹ nhàng để thẩm thấu.";
  
  return { suitable, ingredients, usage };
}

function getProductConsultationDetails(p: any) {
  const desc = p.description || "";
  const excerpt = p.excerpt || "";
  const meta = p.meta && typeof p.meta === "object" ? p.meta as Record<string, unknown> : {};

  const metaSkinType = typeof meta.skinType === "string" ? meta.skinType.trim() : "";
  const metaIngredients = typeof meta.ingredients === "string" ? meta.ingredients.trim() : "";
  const metaUsage = typeof meta.howToUse === "string" ? meta.howToUse.trim() : "";
  const metaBenefits = typeof meta.benefits === "string" ? meta.benefits.trim() : "";
  const metaVolume = typeof meta.volume === "string" ? meta.volume.trim() : "";
  const metaOrigin = typeof meta.origin === "string" ? meta.origin.trim() : "";

  let suitable = metaSkinType || extractSection(desc, "Phù hợp") || extractSection(excerpt, "Phù hợp");
  let ingredients = metaIngredients || extractSection(desc, "Thành phần nổi bật") || extractSection(desc, "Thành phần") || extractSection(excerpt, "Thành phần");
  let usage = metaUsage || extractSection(desc, "Hướng dẫn sử dụng") || extractSection(desc, "Cách dùng") || extractSection(excerpt, "Hướng dẫn sử dụng") || extractSection(excerpt, "Cách dùng");

  if (!suitable) suitable = "Phù hợp với nhiều nhu cầu làm đẹp. Nếu da nhạy cảm, bạn nên thử trên vùng nhỏ trước khi dùng toàn mặt.";
  if (!ingredients) ingredients = "Công thức được Lumi Beauty chọn lọc theo thông tin sản phẩm và tiêu chí chính hãng.";
  if (!usage) usage = "Dùng theo đúng bước trong routine. Bắt đầu với lượng nhỏ, tăng dần khi đã quen sản phẩm.";

  return {
    suitable,
    ingredients,
    usage,
    benefits: metaBenefits,
    volume: metaVolume,
    origin: metaOrigin,
  };
}

function stripAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

app.post("/api/chat", async (req, res) => {
  try {
    const { message = "", state = {}, imageType, history, skinProfile } = req.body || {};

    // Check if Gemini is configured.
    // If YES, run the intelligent AI chatbot flow.
    if (isGeminiConfigured()) {
      // 1. Handle image upload from customer if they sent an image in history
      const latestHistoryMessage = history && history.length > 0 ? history[history.length - 1] : null;
      const base64Image = latestHistoryMessage?.image || null;

      if (base64Image) {
        try {
          const imageResult = await analyzeUploadedImage(base64Image);
          const searchIntent = {
            intent: "product_recommendation" as const,
            skinType: null,
            concern: null,
            searchKeywords: imageResult.suggestedKeywords || ["serum", "kem chống nắng"],
            budgetMin: null,
            budgetMax: null
          };
          
          const matchedProducts = await searchProductsForRAG(searchIntent);
          
          return res.json({
            reply: imageResult.reply,
            products: matchedProducts.length > 0 ? matchedProducts : undefined,
            options: imageResult.options,
            state: {
              ...state,
              step: "product_consultation",
              hasImage: true
            }
          });
        } catch (imgError) {
          console.error("Gemini image analysis failed, falling back to basic processing:", imgError);
        }
      }

      // 2. Regular text message (1-step Gemini call: local intent + RAG + Gemini synthesis)
      try {
        const intentData = await analyzeUserIntent(message, history || []);
        // Khách đã gửi kết quả phân tích tình trạng da sang chat: câu hỏi không nói loại da / vấn đề da
        // thì lấy từ kết quả đó để lọc sản phẩm, khách không phải mô tả lại làn da
        if (skinProfile && typeof skinProfile === "object") {
          if (!intentData.skinType) intentData.skinType = skinTypeFromProfile(skinProfile);
          if (!intentData.concern) intentData.concern = concernFromProfile(skinProfile);
        }

        let matchedProducts: any[] = [];
        if (intentData.intent === "product_recommendation") {
          matchedProducts = await searchProductsForRAG(intentData);
        }
        
        const aiResponse = await generateChatResponse(
          message,
          history || [],
          intentData,
          matchedProducts,
          skinProfile && typeof skinProfile === "object" ? skinProfile : null
        );

        const recommendedSet = new Set((aiResponse.recommendedProductIds || []).map(String));
        const selectedProducts = recommendedSet.size > 0
          ? matchedProducts.filter(p => recommendedSet.has(String(p.id)))
          : matchedProducts;
        const finalProducts = selectedProducts.length > 0 ? selectedProducts : matchedProducts;

        return res.json({
          reply: aiResponse.reply,
          products: finalProducts.length > 0 ? finalProducts : undefined,
          options: aiResponse.options,
          state: {
            ...state,
            step: aiResponse.step,
            skinType: intentData.skinType || state?.skinType,
            concern: intentData.concern || state?.concern
          }
        });
      } catch (geminiError) {
        console.error("Gemini normal chat analysis failed, falling back to rules-based chatbot:", geminiError);
      }
    }

    console.warn("[Chatbot] GEMINI_API_KEY is not configured or failed. Falling back to rules-based chatbot.");

    const msg = message.toLowerCase().trim();
    const msgClean = stripAccents(msg);

    // 1. Image upload processing
    if (imageType) {
      const category = imageType.includes("skincare") ? "skincare" : imageType.includes("makeup") ? "trang điểm" : "sản phẩm làm đẹp";
      return res.json({
        reply: `Mình đã nhận được ảnh ${category} của bạn! 📸\n\nBạn muốn biết thêm điều gì về sản phẩm này?`,
        options: ["Phù hợp với da tôi không?", "Có sản phẩm giá tốt hơn?", "Cách sử dụng đúng?", "Thành phần chính?"],
        state: { step: "image_received", hasImage: true },
      });
    }

    // 2. Pre-process product consultation search
    const originalWords = message.toLowerCase().trim().split(/\s+/).filter((w: string) => w.length >= 2);
    const cleanWords = msgClean.split(/\s+/).filter((w: string) => w.length >= 2);
    const allWords = [...new Set([...originalWords, ...cleanWords])];

    const stopWords = new Set([
      "cho", "cua", "của", "lam", "dep", "làm", "đẹp", "mua", "ban", "bán", "gia", "giá", 
      "bao", "nhieu", "nhiêu", "co", "có", "khong", "không", "nao", "nào", "tim", "tìm", 
      "ve", "về", "tu", "tư", "van", "vấn", "va", "và", "nay", "này", "loai", "loại", "xem", 
      "tuyet", "voi", "tuyệt", "vời", "minh", "mình", "khao", "tham", "khảo", "thảo", 
      "chao", "chào", "hello", "hi", "ad", "shop", "oi", "ơi", "giup", "giúp", "em", "voi", "với",
      "da", "da ", "trang", "tri", "kho", "nhay", "cam", "hon", "hop", "dau", "thuong",
      "toi", "tôi", "muon", "muốn", "can", "cần", "muon", "muốn", "thich", "thích", "nhung", "nhưng",
      "la", "là", "cai", "cái", "chiec", "chiếc", "mot", "một", "vai", "vài", "nhung", "những"
    ]);
    const productKeywords = allWords.filter((w: string) => !stopWords.has(w));
    
    // Expand search keywords for base makeup cushion / foundation to return both types
    if (msgClean.includes("cushion") || msgClean.includes("kem nen") || message.toLowerCase().includes("kem nền") || msgClean.includes("foundation") || msgClean.includes("phan nuoc") || message.toLowerCase().includes("phấn nước")) {
      if (!productKeywords.includes("cushion")) productKeywords.push("cushion");
      if (!productKeywords.includes("kem nền")) productKeywords.push("kem nền");
      if (!productKeywords.includes("kem nen")) productKeywords.push("kem nen");
      if (!productKeywords.includes("foundation")) productKeywords.push("foundation");
    }

    const UNIQUE_PRODUCT_KEYWORDS = new Set([
      // Brands
      "skin1004", "maybelline", "cocoon", "anessa", "sauvage", "dior", "chanel", "laneige", "clio", "mistine", "judydoll", "3ce", "silkygirl", "bioderma", "romand", "peripera", "bbia", "focallure", "colorkey", "klairs", "dr.pepti", "dr pepti", "cnp", "cnp laboratory",
      // Categories & Product types
      "cushion", "son", "lipstick", "lip", "serum", "toner", "cleanser", "shampoo", "conditioner", "sunscreen", "foundation", "cream", "mask", "blush", "mascara", "eyeliner", "eyebrow", "eyeshadow", "powder", "concealer", "perfume", "mist",
      // Key vietnamese product keywords (with and without accents!)
      "phan nuoc", "phấn nước", "sua rua mat", "sữa rửa mặt", "tay trang", "tẩy trang", "kem chong nang", "kem chống nắng", "kem nen", "kem nền", "kem duong", "kem dưỡng", "mat na", "mặt nạ", "dau goi", "dầu gội", "dau xa", "dầu xả", "nuoc hoa", "nước hoa", "xit thom", "xịt thơm", "phan ma", "phấn má", "phan phu", "phấn phủ", "ke mat", "kẻ mắt", "chi ke may", "chì kẻ mày", "phan mat", "phấn mắt", "che khuyet diem", "che khuyết điểm",
      // Specific named items
      "hau giang", "hậu giang", "hung yen", "hưng yên", "dak lak", "đắk lắk", "pomelo", "centella", "madagascar",
      "wishes", "santal", "night", "rose", "winter melon"
    ]);
    const hasUniqueKeyword = productKeywords.some((kw: string) => UNIQUE_PRODUCT_KEYWORDS.has(kw));
    
    // We only trigger product consultation search if we are in free-form steps OR the message contains a unique brand keyword
    const shouldSearchProduct = (
      state.step === "greeting" || 
      state.step === "free" || 
      state.step === "product_type" || 
      state.step === "product_consultation" ||
      hasUniqueKeyword
    );

    let matchedProducts: any[] = [];
    // Câu nêu loại sản phẩm ("kem chống nắng cho da dầu") -> tìm theo đúng loại, không tách từ lẻ
    // (tách từ lẻ thì "Kem Nền ... Chống Nắng" khớp đủ "kem" + "chống" + "nắng" và bị gợi ý nhầm)
    const typedProducts = await searchCatalogByProductType(message, history || []);
    if (typedProducts.length > 0) {
      matchedProducts = typedProducts.slice(0, 5);
    } else if (shouldSearchProduct && productKeywords.length > 0) {
      const uniqueKws = productKeywords.filter((kw: string) => UNIQUE_PRODUCT_KEYWORDS.has(kw));
      let whereClause: any = {};
      
      if (uniqueKws.length > 0) {
        whereClause = {
          status: "published",
          stockStatus: "instock",
          OR: [
            ...uniqueKws.map((kw: string) => ({ name: { contains: kw, mode: "insensitive" as const } })),
            ...uniqueKws.map((kw: string) => ({ slug: { contains: kw, mode: "insensitive" as const } })),
          ]
        };
      } else {
        whereClause = {
          status: "published",
          stockStatus: "instock",
          OR: [
            ...productKeywords.map((kw: string) => ({ name: { contains: kw, mode: "insensitive" as const } })),
            ...productKeywords.map((kw: string) => ({ slug: { contains: kw, mode: "insensitive" as const } })),
          ]
        };
      }

      const dbProducts = await prisma.product.findMany({
        where: whereClause,
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          primaryCategory: { select: { name: true } }
        },
        take: 30
      });
      
      if (dbProducts.length > 0) {
        const ranked = dbProducts.map(p => {
          const nameClean = stripAccents(p.name.toLowerCase());
          const slugClean = p.slug.toLowerCase();
          let score = 0;
          productKeywords.forEach((kw: string) => {
            const hasMatch = nameClean.includes(kw) || 
                             (kw === "toner" && (nameClean.includes("nuoc hoa hong") || nameClean.includes("nuoc than"))) ||
                             (kw === "nuoc hoa hong" && nameClean.includes("toner")) ||
                             (kw === "nuoc than" && nameClean.includes("toner"));
            if (hasMatch) score += 3;

            const hasSlugMatch = slugClean.includes(kw) || 
                                 (kw === "toner" && (slugClean.includes("nuoc-hoa-hong") || slugClean.includes("nuoc-than"))) ||
                                 (kw === "nuoc-hoa-hong" && slugClean.includes("toner")) ||
                                 (kw === "nuoc-than" && slugClean.includes("toner"));
            if (hasSlugMatch) score += 2;
          });
          
          // Negative constraints: penalize products that are of wrong types
          const queryHasBlush = productKeywords.some((kw: string) => ["ma", "hong", "blush", "blusher", "makeup", "trang diem", "trang", "diem"].includes(kw));
          const prodHasBlush = nameClean.includes("ma hong") || nameClean.includes("blush") || nameClean.includes("blusher") || slugClean.includes("blush");
          if (prodHasBlush && !queryHasBlush) {
            score = 0;
          }
          
          const queryHasLip = productKeywords.some((kw: string) => ["son", "lip", "lipstick", "moi", "môi", "makeup", "trang diem", "trang", "diem"].includes(kw));
          const prodHasLip = nameClean.includes("son") || nameClean.includes("lipstick") || nameClean.includes("lip") || slugClean.includes("son") || slugClean.includes("lipstick");
          if (prodHasLip && !queryHasLip) {
            score = 0;
          }
          
          const queryHasFrag = productKeywords.some((kw: string) => ["thom", "perfume", "mist", "santal", "sauvage", "dior", "chanel", "makeup", "trang diem", "trang", "diem"].includes(kw));
          const prodHasFrag = (nameClean.includes("nuoc hoa") && !nameClean.includes("nuoc hoa hong")) || nameClean.includes("perfume") || nameClean.includes("mist") || nameClean.includes("thom") || slugClean.includes("fragrance");
          const isWaterCleanserOrBase = nameClean.includes("tay trang") || nameClean.includes("phan nuoc");
          if (prodHasFrag && !queryHasFrag && !isWaterCleanserOrBase) {
            score = 0;
          }
          
          return { product: p, score };
        });
        
        const sortedRanked = ranked
          .filter(r => r.score >= 3 && (hasUniqueKeyword || r.score >= 6))
          .sort((a, b) => b.score - a.score);
          
        const selectedProducts: any[] = [];
        const brandsList = ["skin1004", "maybelline", "cocoon", "anessa", "sauvage", "dior", "chanel", "laneige", "clio", "mistine", "judydoll", "3ce", "silkygirl", "bioderma", "romand", "peripera", "bbia", "focallure", "colorkey", "klairs", "dr.pepti", "cnp"];
        
        function getBrandOfProduct(name: string): string {
          const nameLower = name.toLowerCase();
          for (const b of brandsList) {
            if (nameLower.includes(b)) return b;
          }
          return "other";
        }
        
        function getTypeOfProduct(name: string): string {
          const nameLower = name.toLowerCase();
          if (nameLower.includes("cushion") || nameLower.includes("phan nuoc") || nameLower.includes("phấn nước")) return "cushion";
          if (nameLower.includes("kem nen") || nameLower.includes("kem nền") || nameLower.includes("foundation")) return "foundation";
          return "other";
        }

        const isBaseQuery = msgClean.includes("cushion") || msgClean.includes("kem nen") || message.toLowerCase().includes("kem nền") || msgClean.includes("foundation") || msgClean.includes("phan nuoc") || message.toLowerCase().includes("phấn nước");
        const isLipQuery = msgClean.includes("son") || msgClean.includes("lipstick") || msgClean.includes("lip");

        if (isBaseQuery) {
          const cushions = sortedRanked.filter(r => getTypeOfProduct(r.product.name) === "cushion");
          const foundations = sortedRanked.filter(r => getTypeOfProduct(r.product.name) === "foundation");
          const others = sortedRanked.filter(r => {
            const t = getTypeOfProduct(r.product.name);
            return t !== "cushion" && t !== "foundation";
          });

          const selectedCushions: any[] = [];
          const selectedFoundations: any[] = [];
          const brandCounts: Record<string, number> = {};

          const addWithBrandLimit = (item: any, dest: any[]) => {
            const br = getBrandOfProduct(item.product.name);
            if (!brandCounts[br]) brandCounts[br] = 0;
            if (brandCounts[br] < 2) {
              dest.push(item.product);
              brandCounts[br]++;
              return true;
            }
            return false;
          };

          for (const item of cushions) {
            addWithBrandLimit(item, selectedCushions);
            if (selectedCushions.length >= 2) break;
          }
          for (const item of foundations) {
            addWithBrandLimit(item, selectedFoundations);
            if (selectedFoundations.length >= 2) break;
          }

          // Alternate them
          const maxLen = Math.max(selectedCushions.length, selectedFoundations.length);
          for (let i = 0; i < maxLen; i++) {
            if (selectedCushions[i]) selectedProducts.push(selectedCushions[i]);
            if (selectedFoundations[i]) selectedProducts.push(selectedFoundations[i]);
          }

          // Fill if under 5
          if (selectedProducts.length < 5) {
            const remaining = [...cushions, ...foundations].filter(item => !selectedProducts.find(s => s.id === item.product.id));
            for (const item of remaining) {
              const br = getBrandOfProduct(item.product.name);
              if (!brandCounts[br]) brandCounts[br] = 0;
              if (brandCounts[br] < 2) {
                selectedProducts.push(item.product);
                brandCounts[br]++;
              }
              if (selectedProducts.length >= 5) break;
            }
          }

          // Fill with others
          if (selectedProducts.length < 5) {
            for (const item of others) {
              const br = getBrandOfProduct(item.product.name);
              if (!brandCounts[br]) brandCounts[br] = 0;
              if (brandCounts[br] < 2) {
                selectedProducts.push(item.product);
                brandCounts[br]++;
              }
              if (selectedProducts.length >= 5) break;
            }
          }
        } else if (isLipQuery) {
          const brandCounts: Record<string, number> = {};
          
          // Pass 1: select at most 1 product per brand
          for (const item of sortedRanked) {
            const p = item.product;
            const brand = getBrandOfProduct(p.name);
            if (brand === "other" || !brandCounts[brand]) {
              selectedProducts.push(p);
              if (brand !== "other") brandCounts[brand] = 1;
            }
            if (selectedProducts.length >= 5) break;
          }
          
          // Pass 2: fill if not enough unique brands
          if (selectedProducts.length < 5) {
            for (const item of sortedRanked) {
              const p = item.product;
              if (!selectedProducts.find(s => s.id === p.id)) {
                selectedProducts.push(p);
              }
              if (selectedProducts.length >= 5) break;
            }
          }
        } else {
          // Standard selection logic
          const brandCounts: Record<string, number> = {};
          const typeCounts: Record<string, number> = {};
          
          for (const item of sortedRanked) {
            const p = item.product;
            const brand = getBrandOfProduct(p.name);
            const type = getTypeOfProduct(p.name);
            
            if (!brandCounts[brand]) brandCounts[brand] = 0;
            if (!typeCounts[type]) typeCounts[type] = 0;
            
            const allowBrand = brandCounts[brand] < 2;
            const allowType = type === "other" || typeCounts[type] < 3;
            
            if (allowBrand && allowType) {
              selectedProducts.push(p);
              brandCounts[brand]++;
              typeCounts[type]++;
            }
            if (selectedProducts.length >= 5) break;
          }
          
          if (selectedProducts.length < 5) {
            const selectedIds = new Set(selectedProducts.map(p => p.id));
            for (const item of sortedRanked) {
              const p = item.product;
              if (!selectedIds.has(p.id)) {
                selectedProducts.push(p);
              }
              if (selectedProducts.length >= 5) break;
            }
          }
        }

        matchedProducts = selectedProducts;
      }
    }

    if (hasUniqueKeyword && matchedProducts.length === 0) {
      return res.json({
        reply: `Lumi Beauty hiện chưa có dòng sản phẩm nào khớp với từ khóa "${message}".\n\nBạn có muốn tham khảo các thương hiệu nổi bật có sẵn tại shop như **Skin1004**, **Cocoon**, **Maybelline**, **Dior**, **Chanel**... không? 💕`,
        options: ["🧴 Skincare Skin1004", "🌱 Mỹ phẩm Cocoon", "💄 Trang điểm Maybelline", "✨ Nước hoa cao cấp"],
        state: {
          ...state,
          step: "free"
        }
      });
    }

    // If new product(s) are found, switch context immediately!
    if (matchedProducts.length > 0) {
      const topProduct = matchedProducts[0];
      const details = getProductConsultationDetails(topProduct);
      const priceFormatted = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(topProduct.priceMin ?? 0));
      
      let replyText = `🌸 **Lumi AI đã tìm thấy sản phẩm phù hợp nhất:**\n\n`;
      replyText += `🛍️ **${topProduct.name}**\n`;
      replyText += `💰 *Giá bán:* **${priceFormatted}** (Chính hãng tại Lumi Beauty)\n`;
      replyText += `⚖️ *Phù hợp:* ${details.suitable}\n\n`;
      
      const cleanDesc = cleanHtmlForChat(topProduct.excerpt || topProduct.description || "");
      if (cleanDesc) {
        replyText += `📝 *Thông tin sơ lược:*\n${cleanDesc.slice(0, 180)}${cleanDesc.length > 180 ? "..." : ""}\n\n`;
      }
      
      if (matchedProducts.length > 1) {
        replyText += `Ngoài ra, shop còn có **${matchedProducts.length - 1} sản phẩm liên quan** dòng này, bạn xem danh sách bên dưới nhé! 👇\n\n`;
      }
      
      replyText += `Bạn muốn tìm hiểu thêm thông tin nào dưới đây về **${topProduct.name}**?`;
      
      return res.json({
        reply: replyText,
        products: matchedProducts.map(p => {
          const price = Number(p.priceMin ?? 0);
          const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
          const discount = comparePrice && comparePrice > price
            ? Math.round((1 - price / comparePrice) * 100) : undefined;
          return {
            id: p.id.toString(),
            name: p.name,
            slug: p.slug,
            price,
            comparePrice,
            discount,
            category: p.primaryCategory?.name ?? "",
            image: p.images[0]?.path
          };
        }),
        options: ["📖 Hướng dẫn sử dụng", "🧪 Thành phần chính", "⚖️ Phù hợp da nào?", "⭐ Xem đánh giá", "🛍️ Đặt mua ngay"],
        state: {
          ...state,
          step: "product_consultation",
          consultedProductId: topProduct.id.toString()
        }
      });
    }

    // 3. Handle follow-up questions for currently consulted product
    if (state.step === "product_consultation" && state.consultedProductId) {
      const product = await prisma.product.findUnique({
        where: { id: BigInt(state.consultedProductId) },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          primaryCategory: { select: { name: true } }
        }
      });
      
      if (product) {
        const details = getProductConsultationDetails(product);
        const priceFormatted = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(product.priceMin ?? 0));
        
        // A. How to use / usage
        if (msgClean.includes("huong dan") || msgClean.includes("cach dung") || msgClean.includes("su dung") || msgClean.includes("dung nhu the nao") || msgClean.includes("dung the nao") || msgClean.includes("su dung dung")) {
          return res.json({
            reply: `📖 **Hướng dẫn sử dụng cho ${product.name}:**\n\n${details.usage}\n\nBạn có muốn hỏi thêm gì về thành phần hay cách đặt mua không? 😊`,
            options: ["🧪 Thành phần chính", "⚖️ Phù hợp da nào?", "🛍️ Đặt mua ngay", "💬 Xem sản phẩm khác"],
            state
          });
        }
        
        // B. Ingredients
        if (msgClean.includes("thanh phan") || msgClean.includes("ingredient") || msgClean.includes("chua chat gi") || msgClean.includes("co chat gi") || msgClean.includes("thanh phan chinh")) {
          return res.json({
            reply: `🧪 **Thành phần chính của ${product.name}:**\n\n${details.ingredients}\n\nSản phẩm 100% chính hãng đã qua kiểm định khắt khe của Lumi Beauty! ✨`,
            options: ["📖 Hướng dẫn sử dụng", "⚖️ Phù hợp da nào?", "🛍️ Đặt mua ngay", "💬 Xem sản phẩm khác"],
            state
          });
        }
        
        // C. Skin suitability
        if (msgClean.includes("da gi") || msgClean.includes("da nao") || msgClean.includes("phu hop da") || msgClean.includes("phu hop voi da") || msgClean.includes("da dau") || msgClean.includes("da kho")) {
          return res.json({
            reply: `⚖️ **Sự phù hợp của ${product.name} đối với loại da:**\n\n${details.suitable}\n\nLumi Beauty cam kết tư vấn chuẩn routine khoa học cho bạn! 🌸`,
            options: ["📖 Hướng dẫn sử dụng", "🧪 Thành phần chính", "🛍️ Đặt mua ngay", "💬 Xem sản phẩm khác"],
            state
          });
        }
        
        // D. Reviews
        if (msgClean.includes("danh gia") || msgClean.includes("review") || msgClean.includes("tot khong") || msgClean.includes("co tot")) {
          const dbReviews = await prisma.review.findMany({
            where: { productId: product.id, status: "published" },
            include: { user: { select: { name: true } } },
            take: 3,
            orderBy: { createdAt: "desc" }
          });
          
          let replyText = `⭐ **Đánh giá về sản phẩm ${product.name}:**\n\n`;
          if (dbReviews.length > 0) {
            dbReviews.forEach(r => {
              replyText += `• **${r.user.name}** (${r.rating}/5⭐): "${r.body || "Sản phẩm dùng rất thích!"}"\n`;
            });
          } else {
            replyText += `Sản phẩm này hiện chưa có lượt đánh giá trực tiếp trên web.\n\nTuy nhiên, theo khảo sát thực tế của khách hàng tại cửa hàng Lumi Beauty, sản phẩm nhận được đánh giá trung bình **4.8/5⭐**.\nKhách hàng phản hồi rất tốt về hiệu quả sử dụng thực tế và độ êm dịu, không gây bí da! 💖`;
          }
          
          return res.json({
            reply: replyText,
            options: ["📖 Hướng dẫn sử dụng", "🧪 Thành phần chính", "🛍️ Đặt mua ngay", "💬 Xem sản phẩm khác"],
            state
          });
        }
        
        // E. Purchase / Order
        if (msgClean.includes("dat mua") || msgClean.includes("mua ngay") || msgClean.includes("mua") || msgClean.includes("dat hang") || msgClean.includes("order") || msgClean.includes("mua san pham")) {
          const productList = [{
            id: product.id.toString(),
            name: product.name,
            slug: product.slug,
            price: Number(product.priceMin ?? 0),
            comparePrice: product.compareAtPriceMin ? Number(product.compareAtPriceMin) : undefined,
            category: product.primaryCategory?.name ?? "",
            image: product.images[0]?.path
          }];
          
          return res.json({
            reply: `🛒 **Đặt mua sản phẩm ${product.name}:**\n\nBạn nhấp vào thẻ sản phẩm bên dưới để xem chi tiết và thêm vào giỏ hàng nhé!\n\nLumi Beauty đang hỗ trợ Freeship đơn từ 500K đó ạ! 🚚`,
            products: productList,
            options: ["📖 Hướng dẫn sử dụng", "🧪 Thành phần chính", "💬 Xem sản phẩm khác"],
            state
          });
        }

        // F. Reset context if they explicitly request another product or general consultation
        if (msgClean.includes("xem san pham khac") || msgClean.includes("khac") || msgClean.includes("san pham khac")) {
          return res.json({
            reply: "Bạn muốn mình tư vấn dòng sản phẩm nào khác? 🌸",
            options: ["🧴 Skincare chăm sóc da", "💄 Trang điểm", "💇‍♀️ Chăm sóc tóc", "✨ Nước hoa"],
            state: { ...state, step: "product_type", consultedProductId: undefined }
          });
        }
      }
    }

    // 4. Fallback to image options step handlers
    if (state.step === "image_received" || state.step === "image_question") {
      if (msgClean.includes("phu hop") || msgClean.includes("da")) {
        return res.json({
          reply: "Để tư vấn chính xác, cho mình hỏi thêm **loại da** của bạn nhé:",
          options: ["Da dầu", "Da khô", "Da hỗn hợp", "Da nhạy cảm"],
          state: { step: "skin_type", hasImage: true },
        });
      }
      if (msgClean.includes("gia") || msgClean.includes("re hon") || msgClean.includes("tuong tu")) {
        const products = await searchSimilarProducts(["serum","dưỡng","chăm sóc"]);
        return res.json({
          reply: "Đây là một số sản phẩm tương tự với **mức giá tốt** tại Lumi Beauty:",
          products,
          followUp: "Bạn muốn xem thêm hoặc cần tư vấn kỹ hơn không? 😊",
          state: { step: "free" },
        });
      }
      if (msgClean.includes("cach dung") || msgClean.includes("su dung")) {
        return res.json({
          reply: "💆‍♀️ **Cách dùng chuẩn:**\n\n1. Rửa mặt sạch với sữa rửa mặt dịu nhẹ\n2. Thấm khô mặt bằng khăn sạch\n3. Lấy lượng vừa đủ (bằng hạt đậu) thoa đều lên mặt\n4. Massage nhẹ nhàng theo chiều từ trong ra ngoài\n5. Dùng sáng & tối để đạt hiệu quả tốt nhất\n\n⚠️ Nên patch test 24h trước khi dùng toàn mặt",
          state: { step: "image_question", hasImage: true },
          options: ["Phù hợp với da tôi không?", "Có sản phẩm giá tốt hơn?"],
        });
      }
      if (msgClean.includes("thanh phan") || msgClean.includes("ingredient")) {
        return res.json({
          reply: "🧪 **Thành phần cần lưu ý khi chọn skincare:**\n\n✅ **Tốt cho da:** Hyaluronic Acid (dưỡng ẩm), Niacinamide (sáng da), Ceramide (hàng rào da), Vitamin C (chống oxi hóa)\n\n⚠️ **Cần thận trọng:** Alcohol, Fragrance (da nhạy cảm), Retinol (phụ nữ mang thai)\n\nBạn muốn mình gợi ý sản phẩm không chứa thành phần gây kích ứng không?",
          state: { step: "image_question", hasImage: true },
          options: ["Gợi ý sản phẩm dịu nhẹ", "Có sản phẩm giá tốt hơn?"],
        });
      }
      if (msgClean.includes("diu nhe") || msgClean.includes("nhay cam")) {
        const products = await searchSimilarProducts(["nhạy cảm","dịu nhẹ","sensitive","gentle"]);
        return res.json({
          reply: "🌸 Sản phẩm dịu nhẹ cho da nhạy cảm tại Lumi Beauty:",
          products,
          followUp: "Tất cả sản phẩm đều 100% chính hãng có tem kiểm định! 🔐",
          state: { step: "free" },
        });
      }
    }


    if (state.step === "greeting" || state.step === "free") {
      if (msgClean.includes("nuoc hoa") || msgClean.includes("perfume") || msgClean.includes("body mist") || msgClean.includes("bodymist") || msgClean.includes("mist") || msgClean.includes("huong thom") || msgClean.includes("mui huong") || msgClean.includes("thom")) {
        return res.json({
          reply: "Lumi AI sẵn sàng tư vấn nước hoa cho bạn! 🌸\n\nBạn đã xem tham khảo dòng sản phẩm nào chưa, hay muốn mình tư vấn từ đầu dựa theo phong cách và mục đích sử dụng?",
          options: ["Tư vấn theo phong cách / mục đích ✨", "Mình đã tham khảo một vài loại rồi 🔍"],
          state: { step: "fragrance_init", concern: "nước hoa" }
        });
      }
      if (msgClean.includes("toc") || msgClean.includes("dau goi") || msgClean.includes("dau xa") || msgClean.includes("u toc") || msgClean.includes("duong toc") || msgClean.includes("shampoo") || msgClean.includes("conditioner") || msgClean.includes("hair")) {
        return res.json({
          reply: "💇‍♀️ Lumi AI có thể tư vấn sản phẩm chăm sóc tóc nào cho bạn dưới đây?",
          options: ["Dầu gội", "Dầu xả", "Serum dưỡng tóc", "Mặt nạ tóc"],
          state: { step: "hair_type", concern: "chăm sóc tóc" }
        });
      }
      if (msgClean.includes("skincare") || msgClean.includes("cham soc da") || msgClean.includes("duong da") || msgClean.includes("da ") || msgClean.includes("tay trang") || msgClean.includes("sua rua mat") || msgClean.includes("kem duong") || msgClean.includes("kem chong nang") || msgClean.includes("serum") || msgClean.includes("toner") || msgClean.includes("nuoc hoa hong")) {
        return res.json({
          reply: "🧴 Để tư vấn chăm sóc da hiệu quả nhất, bạn đang quan tâm cụ thể đến dòng sản phẩm nào dưới đây?",
          options: ["Sữa rửa mặt / Tẩy trang 🧼", "Kem dưỡng / Serum phục hồi 💧", "Kem chống nắng bảo vệ da ☀️", "Tư vấn theo loại da & vấn đề về da ⚖️"],
          state: { step: "skincare_init" }
        });
      }
      if (msgClean.includes("trang diem") || msgClean.includes("makeup") || msgClean.includes("son ") || msgClean.includes("sonmoi") || msgClean.includes("cushion") || msgClean.includes("kem nen") || msgClean.includes("phan")) {
        return res.json({
          reply: "💄 Bạn muốn mình tư vấn sản phẩm trang điểm nào cụ thể, hay muốn mình giới thiệu các sản phẩm hot nhất?",
          options: ["Son môi 💋", "Kem nền / Cushion 💎", "Phấn má / Phấn phủ 🌸", "Mascara / Kẻ mắt 👁", "Xem các sản phẩm bán chạy nhất 🔥"],
          state: { step: "makeup_init" }
        });
      }
      if (msgClean.includes("tư vấn") || msgClean.includes("tu van") || msgClean.includes("chọn") || msgClean.includes("chon") || msgClean.includes("gợi ý") || msgClean.includes("goi y") || msgClean.includes("mua") || msgClean.includes("san pham") || msgClean.includes("sản phẩm")) {
        return res.json({
          reply: "Mình rất vui được hỗ trợ bạn! 🌸\n\nBạn đang muốn tư vấn **sản phẩm gì**?",
          options: ["🧴 Skincare chăm sóc da", "💄 Trang điểm", "💇‍♀️ Chăm sóc tóc", "✨ Nước hoa", "☀️ Kem chống nắng", "💧 Serum / Tinh chất"],
          state: { step: "product_type" },
        });
      }
      if (msgClean.includes("ship") || msgClean.includes("van chuyen") || msgClean.includes("giao hang")) {
        return res.json({ reply: "🚚 **Chính sách vận chuyển:**\n\n• Miễn phí ship cho đơn từ **500K**\n• Dưới 500K: phí ship **50.000đ**\n• Thanh toán chuyển khoản: **miễn phí ship** mọi đơn\n• Thời gian: **2-5 ngày** làm việc\n• Hỗ trợ giao nhanh trong 24h (nội thành HCM & HN)", state });
      }
      if (msgClean.includes("doi tra") || msgClean.includes("hoan tien") || msgClean.includes("return")) {
        return res.json({ reply: "🔄 **Chính sách đổi trả:**\n\n• Đổi trả trong **7 ngày** nếu lỗi NSX\n• Hoàn tiền **100%** nếu hàng không đúng mô tả\n• Quy trình nhanh chóng, không rắc rối\n• Liên hệ hotline để được hỗ trợ ngay", state });
      }
      if (msgClean.includes("khuyen mai") || msgClean.includes("sale") || msgClean.includes("giam")) {
        return res.json({ reply: "🎉 **Khuyến mãi đang chạy:**\n\n• Giảm đến **11%** hàng trăm sản phẩm\n• Flash sale hàng tuần thứ 6-7\n• Freeship đơn từ 500K\n• Tặng quà sinh nhật cho thành viên VIP\n\nVào mục **Sản phẩm** để xem deal nhé!", state });
      }
      if (msgClean.includes("lien he") || msgClean.includes("hotline") || msgClean.includes("ho tro")) {
        return res.json({ reply: "📞 **Liên hệ Lumi Beauty:**\n\n• Email: support@lumibeauty.vn\n• Hotline: **1800-xxxx** (miễn phí)\n• Zalo OA: Lumi Beauty Official\n• Giờ làm việc: **8:00 - 21:00** mỗi ngày\n\nPhản hồi trong vòng **15 phút**! ⚡", state });
      }
      return res.json({
        reply: "Mình có thể giúp bạn gì hôm nay? 💕",
        options: ["✨ Tư vấn sản phẩm", "🚚 Vận chuyển", "💝 Khuyến mãi", "📞 Liên hệ"],
        state: { ...state, step: "free" },
      });
    }

    if (state.step === "product_type") {
      if (msgClean.includes("trang diem") || msgClean.includes("makeup") || msgClean.includes("son") ||
          msgClean.includes("kem nen") || msgClean.includes("mascara") || msgClean.includes("phan")) {
        return res.json({
          reply: "💄 Bạn muốn mình tư vấn sản phẩm trang điểm nào cụ thể, hay muốn mình giới thiệu các sản phẩm hot nhất?",
          options: ["Son môi 💋", "Kem nền / Cushion 💎", "Phấn má / Phấn phủ 🌸", "Mascara / Kẻ mắt 👁", "Xem các sản phẩm bán chạy nhất 🔥"],
          state: { step: "makeup_init" },
        });
      }
      if (msgClean.includes("toc") || msgClean.includes("goi") || msgClean.includes("xa") || msgClean.includes("shampoo") || msgClean.includes("conditioner") || msgClean.includes("hair")) {
        return res.json({
          reply: "💇‍♀️ Lumi AI có thể tư vấn sản phẩm chăm sóc tóc nào cho bạn dưới đây?",
          options: ["Dầu gội", "Dầu xả", "Serum dưỡng tóc", "Mặt nạ tóc"],
          state: { step: "hair_type", concern: "chăm sóc tóc" },
        });
      }
      if (msgClean.includes("nuoc hoa") || msgClean.includes("perfume") || msgClean.includes("mist") || msgClean.includes("huong thom") || msgClean.includes("fragrance")) {
        return res.json({
          reply: "Lumi AI sẵn sàng tư vấn nước hoa cho bạn! 🌸\n\nBạn đã xem tham khảo dòng sản phẩm nào chưa, hay muốn mình tư vấn từ đầu dựa theo phong cách và mục đích sử dụng?",
          options: ["Tư vấn theo phong cách / mục đích ✨", "Mình đã tham khảo một vài loại rồi 🔍"],
          state: { step: "fragrance_init", concern: "nước hoa" }
        });
      }
      if (msgClean.includes("chong nang") || msgClean.includes("sunscreen") || msgClean.includes("spf")) {
        return res.json({
          reply: "☀️ Kem **chống nắng** rất quan trọng! Để chọn đúng loại, bạn có **loại da** nào?",
          options: ["Da dầu", "Da khô", "Da hỗn hợp", "Da nhạy cảm"],
          state: { step: "skin_type", concern: "chống nắng" },
        });
      }
      const productHint = msgClean.includes("serum") || msgClean.includes("tinh chat") ? "serum / tinh chất"
        : msgClean.includes("thien nhien") || msgClean.includes("organic") ? "mỹ phẩm thiên nhiên"
        : msgClean.includes("duong am") || msgClean.includes("moisturizer") ? "kem dưỡng ẩm"
        : msgClean.includes("lam sach") || msgClean.includes("rua mat") || msgClean.includes("tay trang") ? "làm sạch da"
        : "skincare";
      return res.json({
        reply: `Hiểu rồi! Bạn quan tâm đến **${productHint}** 👍\n\nĐể gợi ý sản phẩm phù hợp nhất, bạn có **loại da** nào?`,
        options: ["Da dầu", "Da khô", "Da hỗn hợp", "Da nhạy cảm", "Da thường"],
        state: { step: "skin_type", productHint },
      });
    }

    if (state.step === "fragrance_init") {
      if (msgClean.includes("phong cach") || msgClean.includes("muc dich") || msgClean.includes("tu dau") || msgClean.includes("từ đầu")) {
        return res.json({
          reply: "Để Lumi AI gợi ý mùi hương phù hợp nhất, bạn thuộc nhóm phong cách hoặc nhu cầu nào dưới đây?",
          options: [
            "Nước hoa nữ - Nhẹ nhàng, thanh mát (Đi học / Đi làm) 🌸",
            "Nước hoa nữ - Sang trọng, quyến rũ (Hẹn hò / Tiệc tùng) ✨",
            "Nước hoa nam - Ấm áp, nam tính (Lưu hương lâu) 👔",
            "Body mist dịu nhẹ (Sử dụng hàng ngày) 🍇"
          ],
          state: { step: "fragrance_style" }
        });
      }
      if (msgClean.includes("da xem") || msgClean.includes("tham khao") || msgClean.includes("roi") || msgClean.includes("rồi")) {
        return res.json({
          reply: "Tuyệt vời! Bạn đang quan tâm đến loại nước hoa hay thương hiệu nào vậy (ví dụ: Chanel, Sauvage, Le Labo, Into The Night...)?\n\nHãy nhắn tên cho mình biết nhé! 💬",
          state: { step: "fragrance_already_referenced" }
        });
      }

      // Fallback check if they just typed something like Sauvage/Chanel directly
      const fragProducts = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          OR: [
            { primaryCategory: { slug: "fragrance" } },
            { primaryCategory: { parent: { slug: "fragrance" } } }
          ]
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } }
      });
      const results = fragProducts.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));
      const matched = results.filter(p => stripAccents(p.name.toLowerCase()).includes(msgClean));
      if (matched.length > 0) {
        return res.json({
          reply: `Lumi AI tìm thấy nước hoa trùng khớp với yêu cầu của bạn:`,
          products: matched,
          followUp: "Bạn có muốn xem chi tiết hoặc cần tư vấn gì thêm không? 😊",
          state: { step: "free" }
        });
      }

      return res.json({
        reply: "Bạn muốn mình tư vấn nước hoa theo phong cách / mục đích hay tìm kiếm loại bạn đã tham khảo?",
        options: ["Tư vấn theo phong cách / mục đích ✨", "Mình đã tham khảo một vài loại rồi 🔍"],
        state
      });
    }

    if (state.step === "fragrance_already_referenced") {
      const fragProducts = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          OR: [
            { primaryCategory: { slug: "fragrance" } },
            { primaryCategory: { parent: { slug: "fragrance" } } }
          ]
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } }
      });

      const results = fragProducts.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));

      const matched = results.filter(p => {
        const nameClean = stripAccents(p.name.toLowerCase());
        const brandClean = stripAccents(((p as any).brand || "").toLowerCase());
        return nameClean.includes(msgClean) || msgClean.includes(nameClean) || msgClean.includes(p.slug) || (brandClean && msgClean.includes(brandClean));
      });

      if (matched.length > 0) {
        return res.json({
          reply: `✨ Mình tìm thấy **${matched.length} sản phẩm** nước hoa phù hợp nhất với từ khóa của bạn:`,
          products: matched,
          followUp: "Bạn click vào sản phẩm để xem chi tiết nhé! Bạn có cần mình tư vấn gì thêm không? 😊",
          state: { step: "free" }
        });
      }

      return res.json({
        reply: `Lumi Beauty hiện chưa có dòng nước hoa khớp với từ khóa "${message}". Bạn thử nhập tên khác xem sao nhé, hoặc chọn gợi ý bên dưới:`,
        options: ["Tư vấn theo phong cách / mục đích ✨", "Nhập lại tên nước hoa 🔍"],
        state: { step: "fragrance_init" }
      });
    }

    if (state.step === "fragrance_style") {
      const fragProducts = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          OR: [
            { primaryCategory: { slug: "fragrance" } },
            { primaryCategory: { parent: { slug: "fragrance" } } }
          ]
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } }
      });

      const results = fragProducts.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));

      let matched: typeof results = [];
      let groupLabel = "";

      if (msgClean.includes("nhe nhang") || msgClean.includes("thanh mat") || msgClean.includes("di hoc") || msgClean.includes("di lam")) {
        matched = results.filter(p => p.slug.includes("wishes") || p.slug.includes("chanel"));
        groupLabel = "Nữ nhẹ nhàng, thanh mát (Đi học, đi làm) 🌸";
      } else if (msgClean.includes("sang trong") || msgClean.includes("quyen ru") || msgClean.includes("hen ho") || msgClean.includes("tiec tung")) {
        matched = results.filter(p => p.slug.includes("chanel") || p.slug.includes("night") || p.slug.includes("santal"));
        groupLabel = "Nữ sang trọng, quyến rũ (Hẹn hò, tiệc tùng) ✨";
      } else if (msgClean.includes("nam") || msgClean.includes("nam tinh") || msgClean.includes("am ap") || msgClean.includes("sauvage")) {
        matched = results.filter(p => p.slug.includes("sauvage") || p.slug.includes("santal"));
        groupLabel = "Nam ấm áp, mạnh mẽ & cá tính 👔";
      } else if (msgClean.includes("body mist") || msgClean.includes("hang ngay") || msgClean.includes("works") || msgClean.includes("xit thom")) {
        matched = results.filter(p => p.slug.includes("mist") || p.slug.includes("works"));
        groupLabel = "Body mist dịu nhẹ sử dụng hàng ngày 🍇";
      } else {
        matched = results.slice(0, 3);
        groupLabel = "Nước hoa bán chạy tại Lumi Beauty 🌟";
      }

      return res.json({
        reply: `✨ Gợi ý dành riêng cho nhóm **${groupLabel}** (${matched.length} sản phẩm):`,
        products: matched,
        followUp: "Bạn có thể nhấp vào sản phẩm để xem chi tiết. Mình có thể hỗ trợ gì thêm không? 💕",
        state: { step: "free" }
      });
    }

    if (state.step === "skincare_init") {
      if (msgClean.includes("sua rua mat") || msgClean.includes("tay trang") || msgClean.includes("lam sach")) {
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            primaryCategory: {
              slug: { in: ["facial-cleanser", "makeup-remover", "cleansing-oil", "cleansing-balm", "cotton-pads"] }
            }
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }],
          take: 4
        });
        const results = products.map(p => ({
          id: p.id.toString(), name: p.name, slug: p.slug,
          price: Number(p.priceMin ?? 0),
          comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
          discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
            ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
          category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
        }));
        return res.json({
          reply: "🧼 Các sản phẩm **Làm sạch da (Tẩy trang & Sữa rửa mặt)** bán chạy hàng đầu tại Lumi Beauty:",
          products: results,
          followUp: "Hãy chọn sản phẩm phù hợp hoặc nhắn cho mình tình trạng da của bạn nhé! 😊",
          state: { step: "free" }
        });
      }

      if (msgClean.includes("kem duong") || msgClean.includes("serum") || msgClean.includes("phuc hoi") || msgClean.includes("kem duong am") || msgClean.includes("tinh chat")) {
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            primaryCategory: {
              slug: { in: ["moisturizer", "serum", "toner"] }
            }
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }],
          take: 4
        });
        const results = products.map(p => ({
          id: p.id.toString(), name: p.name, slug: p.slug,
          price: Number(p.priceMin ?? 0),
          comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
          discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
            ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
          category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
        }));
        return res.json({
          reply: "💧 Các dòng **Tinh chất dưỡng sâu & Kem dưỡng ẩm phục hồi** chuyên biệt:",
          products: results,
          followUp: "Bạn cần phục hồi chuyên sâu hay cấp ẩm dịu nhẹ cho da? Nhắn cho mình biết nhé! 💕",
          state: { step: "free" }
        });
      }

      if (msgClean.includes("kem chong nang") || msgClean.includes("chong nang") || msgClean.includes("sunscreen") || msgClean.includes("bao ve da")) {
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            primaryCategory: { slug: "sunscreen" }
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }],
          take: 4
        });
        const results = products.map(p => ({
          id: p.id.toString(), name: p.name, slug: p.slug,
          price: Number(p.priceMin ?? 0),
          comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
          discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
            ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
          category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
        }));
        return res.json({
          reply: "☀️ Các sản phẩm **Kem chống nắng** bảo vệ da phổ rộng tối ưu:",
          products: results,
          followUp: "Bạn có muốn mình tư vấn kem chống nắng kiềm dầu hay dưỡng ẩm nâng tông không? 🛡️",
          state: { step: "free" }
        });
      }

      return res.json({
        reply: "Để Lumi AI hỗ trợ tốt nhất, cho mình hỏi thêm **loại da** hiện tại của bạn nhé:",
        options: ["Da dầu", "Da khô", "Da hỗn hợp", "Da nhạy cảm", "Da thường"],
        state: { step: "skin_type", productHint: "skincare" }
      });
    }

    if (state.step === "makeup_init") {
      const brandsList = ["skin1004", "maybelline", "cocoon", "anessa", "sauvage", "dior", "chanel", "laneige", "clio", "mistine", "judydoll", "3ce", "silkygirl", "bioderma", "romand", "peripera", "bbia", "focallure", "colorkey", "klairs", "dr.pepti", "cnp"];
      
      function getBrandOfProduct(name: string): string {
        const nameLower = name.toLowerCase();
        for (const b of brandsList) {
          if (nameLower.includes(b)) return b;
        }
        return "other";
      }

      if (msgClean.includes("son")) {
        // Enforce brand diversity for son
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            OR: [
              { primaryCategory: { slug: "lipstick" } },
              { primaryCategory: { parent: { slug: "lipstick" } } }
            ]
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }]
        });

        const selectedProducts: typeof products = [];
        const brandsSeen = new Set<string>();

        // Pass 1: Select at most 1 product per brand
        for (const p of products) {
          const brand = getBrandOfProduct(p.name);
          if (brand === "other" || !brandsSeen.has(brand)) {
            selectedProducts.push(p);
            if (brand !== "other") brandsSeen.add(brand);
          }
          if (selectedProducts.length >= 4) break;
        }

        // Pass 2: Fallback to fill the list if not enough unique brands
        if (selectedProducts.length < 4) {
          for (const p of products) {
            if (!selectedProducts.find(s => s.id === p.id)) {
              selectedProducts.push(p);
            }
            if (selectedProducts.length >= 4) break;
          }
        }

        const results = selectedProducts.map(p => {
          const price = Number(p.priceMin ?? 0);
          const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
          const discount = comparePrice && comparePrice > price
            ? Math.round((1 - price / comparePrice) * 100) : undefined;
          return { id: p.id.toString(), name: p.name, slug: p.slug, price, comparePrice, discount,
            category: p.primaryCategory?.name ?? "", image: p.images[0]?.path };
        });

        return res.json({
          reply: `✨ Dòng sản phẩm **Son môi 💋** nổi bật tại Lumi Beauty:`,
          products: results,
          followUp: "Bạn click vào sản phẩm để xem bảng màu chi tiết và giá sale nhé! 💄",
          state: { step: "free" }
        });
      }

      if (msgClean.includes("kem nen") || msgClean.includes("cushion")) {
        // Enforce both foundation and cushion are present
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            OR: [
              { primaryCategory: { slug: { in: ["foundation", "cushion"] } } },
              { primaryCategory: { parent: { slug: { in: ["foundation", "cushion"] } } } }
            ]
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true, slug: true } } },
          orderBy: [{ isFeatured: "desc" }]
        });

        const foundations = products.filter(p => {
          const cat = p.primaryCategory?.slug || "";
          const nameLower = p.name.toLowerCase();
          return cat === "foundation" || nameLower.includes("kem nền") || nameLower.includes("foundation");
        });
        const cushions = products.filter(p => {
          const cat = p.primaryCategory?.slug || "";
          const nameLower = p.name.toLowerCase();
          return cat === "cushion" || nameLower.includes("cushion") || nameLower.includes("phấn nước") || nameLower.includes("phan nuoc");
        });

        const selected: typeof products = [];
        const fTake = foundations.slice(0, 2);
        const cTake = cushions.slice(0, 2);
        
        // Alternate them
        const maxLen = Math.max(fTake.length, cTake.length);
        for (let i = 0; i < maxLen; i++) {
          if (fTake[i]) selected.push(fTake[i]);
          if (cTake[i]) selected.push(cTake[i]);
        }

        // Fill if not enough
        if (selected.length < 4) {
          for (const p of products) {
            if (!selected.find(s => s.id === p.id)) {
              selected.push(p);
            }
            if (selected.length >= 4) break;
          }
        }

        const results = selected.map(p => {
          const price = Number(p.priceMin ?? 0);
          const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
          const discount = comparePrice && comparePrice > price
            ? Math.round((1 - price / comparePrice) * 100) : undefined;
          return { id: p.id.toString(), name: p.name, slug: p.slug, price, comparePrice, discount,
            category: p.primaryCategory?.name ?? "", image: p.images[0]?.path };
        });

        return res.json({
          reply: `✨ Dòng sản phẩm **Kem nền / Cushion 💎** nổi bật tại Lumi Beauty:`,
          products: results,
          followUp: "Bạn click vào sản phẩm để xem bảng màu chi tiết và giá sale nhé! 💄",
          state: { step: "free" }
        });
      }

      let matchedSlug = "";
      let label = "";

      if (msgClean.includes("phan ma") || msgClean.includes("phan phu") || msgClean.includes("ma hong") || msgClean.includes("phan")) {
        matchedSlug = "blush";
        label = "Phấn má & Phấn phủ 🌸";
      } else if (msgClean.includes("mascara") || msgClean.includes("ke mat") || msgClean.includes("eyeliner")) {
        matchedSlug = "mascara";
        label = "Trang điểm mắt (Mascara & Kẻ mắt) 👁";
      }

      if (matchedSlug) {
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            OR: [
              { primaryCategory: { slug: matchedSlug } },
              { primaryCategory: { parent: { slug: matchedSlug } } }
            ]
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }],
          take: 4
        });
        const results = products.map(p => ({
          id: p.id.toString(), name: p.name, slug: p.slug,
          price: Number(p.priceMin ?? 0),
          comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
          discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
            ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
          category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
        }));
        return res.json({
          reply: `✨ Dòng sản phẩm **${label}** nổi bật tại Lumi Beauty:`,
          products: results,
          followUp: "Bạn click vào sản phẩm để xem bảng màu chi tiết và giá sale nhé! 💄",
          state: { step: "free" }
        });
      }

      const products = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          primaryCategory: { parent: { slug: "makeup" } }
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
        orderBy: [{ isFeatured: "desc" }],
        take: 4
      });
      const results = products.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));

      return res.json({
        reply: "🔥 Các sản phẩm **Trang điểm (Makeup)** đang bán chạy nhất tại Lumi Beauty:",
        products: results,
        followUp: "Bạn có thể cho mình biết cụ thể sản phẩm bạn đang cần tìm kiếm không? 💬",
        state: { step: "free" }
      });
    }


    if (state.step === "skin_type") {
      const skinMap: Record<string,string> = {
        "dầu":"da dầu","khô":"da khô","hỗn hợp":"da hỗn hợp","nhạy cảm":"da nhạy cảm","thường":"da thường"
      };
      let skinType = "";
      for (const [k,v] of Object.entries(skinMap)) if (msgClean.includes(stripAccents(k))) { skinType=v; break; }
      if (!skinType) return res.json({ reply: "Bạn chọn loại da nhé:", options:["Da dầu","Da khô","Da hỗn hợp","Da nhạy cảm","Da thường"], state });

      const skinEmoji: Record<string,string> = { "da dầu":"💧","da khô":"🌊","da hỗn hợp":"⚖️","da nhạy cảm":"🌸","da thường":"✨" };
      const skinTip: Record<string,string> = {
        "da dầu":"cần kiểm soát bã nhờn và làm sạch sâu",
        "da khô":"cần bổ sung độ ẩm và dưỡng chất",
        "da hỗn hợp":"cần cân bằng vùng T và dưỡng ẩm cho má",
        "da nhạy cảm":"cần sản phẩm dịu nhẹ, không kích ứng",
        "da thường":"khá dễ chăm sóc, nên duy trì hàng ngày",
      };
      if (state.concern) {
        return res.json({
          reply: `${skinEmoji[skinType]} **${skinType.charAt(0).toUpperCase()+skinType.slice(1)}** — ${skinTip[skinType]}.\n\nBạn muốn sản phẩm **tầm giá nào**?\n\nVí dụ: *"bình dân"*, *"tầm trung"*, *"cao cấp"*, *"khoảng 300k"*...`,
          state: { step:"budget", skinType, concern: state.concern, hasImage: state.hasImage },
        });
      }
      return res.json({
        reply: `${skinEmoji[skinType]} **${skinType.charAt(0).toUpperCase()+skinType.slice(1)}** — ${skinTip[skinType]}.\n\nBạn đang **gặp vấn đề** gì với da?`,
        options: ["Mụn, lỗ chân lông","Nám, thâm","Lão hóa","Khô ráp","Chống nắng","Trang điểm"],
        state: { step:"concern", skinType, hasImage: state.hasImage, productHint: state.productHint },
      });
    }

    if (state.step === "concern") {
      const cMap: Record<string,string> = {
        "mụn":"mụn","lỗ chân lông":"lỗ chân lông","nám":"nám thâm","thâm":"nám thâm",
        "lão hóa":"lão hóa","lão":"lão hóa","khô":"khô ráp","ráp":"khô ráp",
        "chống nắng":"chống nắng","nắng":"chống nắng","trang điểm":"trang điểm","makeup":"trang điểm",
      };
      let concern = "";
      for (const [k,v] of Object.entries(cMap)) if (msgClean.includes(stripAccents(k))) { concern=v; break; }
      if (!concern) concern = "mụn";

      if (concern === "trang điểm") {
        return res.json({
          reply: `💄 Tuyệt! Mình có thể tư vấn **trang điểm** cho bạn.\n\nBạn đang quan tâm đến sản phẩm nào?\n\nVí dụ: *"son môi"*, *"kem nền"*, *"phấn má"*, *"mascara"*, *"kẻ mắt"*, *"phấn phủ"*... hoặc mô tả theo nhu cầu của bạn!`,
          options: ["Son môi", "Kem nền / Cushion", "Phấn má hồng", "Mascara", "Kẻ mắt", "Phấn phủ"],
          state: { step: "makeup_type", skinType: state.skinType, concern: "trang điểm", hasImage: state.hasImage },
        });
      }
      return res.json({
        reply: `Đã ghi nhận! 💖\n\nBạn muốn sản phẩm **tầm giá nào**?\n\nVí dụ: *"bình dân"*, *"tầm trung"*, *"cao cấp"*, *"khoảng 300k"*, *"dưới 500k"*...`,
        state: { step:"budget", skinType:state.skinType, concern, hasImage:state.hasImage },
      });
    }

    if (state.step === "makeup_type") {
      const brandsList = ["skin1004", "maybelline", "cocoon", "anessa", "sauvage", "dior", "chanel", "laneige", "clio", "mistine", "judydoll", "3ce", "silkygirl", "bioderma", "romand", "peripera", "bbia", "focallure", "colorkey", "klairs", "dr.pepti", "cnp"];
      
      function getBrandOfProduct(name: string): string {
        const nameLower = name.toLowerCase();
        for (const b of brandsList) {
          if (nameLower.includes(b)) return b;
        }
        return "other";
      }

      const isBaseMakeup = msgClean.includes("kem nen") || msgClean.includes("cushion") || message.toLowerCase().includes("kem nền") || msgClean.includes("foundation") || msgClean.includes("phan nuoc") || message.toLowerCase().includes("phấn nước");
      const isLipstick = msgClean.includes("son") || msgClean.includes("lipstick") || msgClean.includes("lip");

      if (isLipstick) {
        // Enforce brand diversity for son
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            OR: [
              { primaryCategory: { slug: "lipstick" } },
              { primaryCategory: { parent: { slug: "lipstick" } } }
            ]
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
          orderBy: [{ isFeatured: "desc" }]
        });

        const selectedProducts: typeof products = [];
        const brandsSeen = new Set<string>();

        // Pass 1: Select at most 1 product per brand
        for (const p of products) {
          const brand = getBrandOfProduct(p.name);
          if (brand === "other" || !brandsSeen.has(brand)) {
            selectedProducts.push(p);
            if (brand !== "other") brandsSeen.add(brand);
          }
          if (selectedProducts.length >= 4) break;
        }

        // Pass 2: Fallback to fill the list if not enough unique brands
        if (selectedProducts.length < 4) {
          for (const p of products) {
            if (!selectedProducts.find(s => s.id === p.id)) {
              selectedProducts.push(p);
            }
            if (selectedProducts.length >= 4) break;
          }
        }

        const results = selectedProducts.map(p => {
          const price = Number(p.priceMin ?? 0);
          const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
          const discount = comparePrice && comparePrice > price
            ? Math.round((1 - price / comparePrice) * 100) : undefined;
          return { id: p.id.toString(), name: p.name, slug: p.slug, price, comparePrice, discount,
            category: p.primaryCategory?.name ?? "", image: p.images[0]?.path };
        });

        return res.json({
          reply: `✨ Đây là **Son môi 💋** hot nhất tại Lumi Beauty (${results.length} sản phẩm):`,
          products: results,
          followUp: `Bạn muốn lọc theo **giá** hoặc xem loại trang điểm khác không? 😊`,
          state: { step: "free" },
        });
      }

      if (isBaseMakeup) {
        // Enforce both foundation and cushion are present
        const products = await prisma.product.findMany({
          where: {
            status: "published", stockStatus: "instock",
            OR: [
              { primaryCategory: { slug: { in: ["foundation", "cushion"] } } },
              { primaryCategory: { parent: { slug: { in: ["foundation", "cushion"] } } } }
            ]
          },
          include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true, slug: true } } },
          orderBy: [{ isFeatured: "desc" }]
        });

        const foundations = products.filter(p => {
          const cat = p.primaryCategory?.slug || "";
          const nameLower = p.name.toLowerCase();
          return cat === "foundation" || nameLower.includes("kem nền") || nameLower.includes("foundation");
        });
        const cushions = products.filter(p => {
          const cat = p.primaryCategory?.slug || "";
          const nameLower = p.name.toLowerCase();
          return cat === "cushion" || nameLower.includes("cushion") || nameLower.includes("phấn nước") || nameLower.includes("phan nuoc");
        });

        const selected: typeof products = [];
        const fTake = foundations.slice(0, 2);
        const cTake = cushions.slice(0, 2);
        
        // Alternate them
        const maxLen = Math.max(fTake.length, cTake.length);
        for (let i = 0; i < maxLen; i++) {
          if (fTake[i]) selected.push(fTake[i]);
          if (cTake[i]) selected.push(cTake[i]);
        }

        // Fill if not enough
        if (selected.length < 4) {
          for (const p of products) {
            if (!selected.find(s => s.id === p.id)) {
              selected.push(p);
            }
            if (selected.length >= 4) break;
          }
        }

        const results = selected.map(p => {
          const price = Number(p.priceMin ?? 0);
          const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
          const discount = comparePrice && comparePrice > price
            ? Math.round((1 - price / comparePrice) * 100) : undefined;
          return { id: p.id.toString(), name: p.name, slug: p.slug, price, comparePrice, discount,
            category: p.primaryCategory?.name ?? "", image: p.images[0]?.path };
        });

        return res.json({
          reply: `✨ Đây là **Kem nền / Cushion 💎** hot nhất tại Lumi Beauty (${results.length} sản phẩm):`,
          products: results,
          followUp: `Bạn muốn lọc theo **giá** hoặc xem loại trang điểm khác không? 😊`,
          state: { step: "free" },
        });
      }

      // Default fallback matching logic
      const makeupMap: Record<string, { slug: string; label: string }> = {
        "phấn má":   { slug:"blush",               label:"Phấn má hồng 🌸" },
        "má hồng":   { slug:"blush",               label:"Phấn má hồng 🌸" },
        "mascara":   { slug:"mascara",             label:"Mascara 👁" },
        "kẻ mắt":    { slug:"eyeliner",            label:"Kẻ mắt" },
        "eyeliner":  { slug:"eyeliner",            label:"Kẻ mắt" },
        "chân mày":  { slug:"eyebrow",             label:"Chì kẻ mày" },
        "mày":       { slug:"eyebrow",             label:"Chì kẻ mày" },
        "eyebrow":   { slug:"eyebrow",             label:"Chì kẻ mày" },
        "phấn mắt":  { slug:"eyeshadow",           label:"Phấn mắt 🎨" },
        "eyeshadow": { slug:"eyeshadow",           label:"Phấn mắt 🎨" },
        "phấn phủ":  { slug:"powder",              label:"Phấn phủ" },
        "phấn":      { slug:"powder",              label:"Phấn phủ" },
        "che khuyết điểm": { slug:"concealer",      label:"Che khuyết điểm" },
        "concealer": { slug:"concealer",           label:"Che khuyết điểm" },
        "triệt sắc":  { slug:"color-corrector",     label:"Triệt sắc" },
        "tạo khối":  { slug:"contour",             label:"Tạo khối" },
        "contour":   { slug:"contour",             label:"Tạo khối" },
        "bắt sáng":  { slug:"highlighter",         label:"Bắt sáng / Highlight" },
        "highlight": { slug:"highlighter",         label:"Bắt sáng / Highlight" },
        "kem lót":   { slug:"primer",              label:"Kem lót" },
        "primer":    { slug:"primer",              label:"Kem lót" },
        "xịt khóa":  { slug:"setting-spray",       label:"Xịt cố định lớp trang điểm" },
        "xịt cố định": { slug:"setting-spray",     label:"Xịt cố định lớp trang điểm" },
      };
      
      let matched: { slug: string; label: string } | null = null;
      for (const [k, v] of Object.entries(makeupMap)) {
        if (msgClean.includes(stripAccents(k))) { matched = v; break; }
      }

      if (!matched) {
        return res.json({
          reply: `Mình chưa rõ bạn muốn tư vấn sản phẩm gì. Bạn chọn thử một loại bên dưới nhé:`,
          options: ["Son môi", "Kem nền / Cushion", "Phấn má hồng", "Mascara", "Kẻ mắt", "Phấn phủ"],
          state,
        });
      }

      const products = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          OR: [
            { primaryCategory: { slug: matched.slug } },
            { primaryCategory: { parent: { slug: matched.slug } } }
          ]
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
        orderBy: [{ isFeatured: "desc" }, { priceMin: "asc" }],
        take: 5,
      });

      const results = products.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));

      if (!results.length) {
        return res.json({
          reply: `Hiện tại Lumi Beauty chưa có **${matched.label}** trong kho. Bạn thử xem các sản phẩm trang điểm khác nhé!`,
          options: ["Son môi", "Kem nền / Cushion", "Phấn má hồng", "Mascara"],
          state: { ...state, step: "makeup_type" },
        });
      }

      return res.json({
        reply: `✨ Đây là **${matched.label}** hot nhất tại Lumi Beauty (${results.length} sản phẩm):`,
        products: results,
        followUp: `Bạn muốn lọc theo **giá** hoặc xem loại trang điểm khác không? 😊`,
        state: { step: "free" },
      });
    }

    if (state.step === "hair_type") {
      const hairMap: Record<string, { slug: string; label: string }> = {
        "dầu gội":     { slug: "shampoo",      label: "Dầu gội 🧴" },
        "gội":         { slug: "shampoo",      label: "Dầu gội 🧴" },
        "shampoo":     { slug: "shampoo",      label: "Dầu gội 🧴" },
        "dầu xả":      { slug: "conditioner",  label: "Dầu xả 🧴" },
        "xả":          { slug: "conditioner",  label: "Dầu xả 🧴" },
        "conditioner": { slug: "conditioner",  label: "Dầu xả 🧴" },
        "serum":       { slug: "hair-serum",   label: "Serum dưỡng tóc ✨" },
        "dưỡng tóc":   { slug: "hair-serum",   label: "Serum dưỡng tóc ✨" },
        "hair serum":  { slug: "hair-serum",   label: "Serum dưỡng tóc ✨" },
        "tonic":       { slug: "hair-serum",   label: "Serum dưỡng tóc ✨" },
        "mặt nạ tóc":  { slug: "hair-mask",    label: "Mặt nạ tóc 💆‍♀️" },
        "ủ tóc":       { slug: "hair-mask",    label: "Mặt nạ tóc 💆‍♀️" },
      };
      let matched: { slug: string; label: string } | null = null;
      for (const [k, v] of Object.entries(hairMap)) {
        if (msgClean.includes(stripAccents(k))) { matched = v; break; }
      }
      if (!matched) {
        return res.json({
          reply: "Bạn chọn loại chăm sóc tóc bên dưới nhé:",
          options: ["Dầu gội", "Dầu xả", "Serum dưỡng tóc", "Mặt nạ tóc"],
          state,
        });
      }
      const products = await prisma.product.findMany({
        where: {
          status: "published", stockStatus: "instock",
          OR: [
            { primaryCategory: { slug: matched.slug } },
            { primaryCategory: { parent: { slug: matched.slug } } }
          ]
        },
        include: { images: { where: { isPrimary: true }, take: 1 }, primaryCategory: { select: { name: true } } },
        orderBy: [{ isFeatured: "desc" }, { priceMin: "asc" }],
        take: 5,
      });
      const results = products.map(p => ({
        id: p.id.toString(), name: p.name, slug: p.slug,
        price: Number(p.priceMin ?? 0),
        comparePrice: p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined,
        discount: p.compareAtPriceMin && p.priceMin && p.compareAtPriceMin > p.priceMin
          ? Math.round((1 - Number(p.priceMin) / Number(p.compareAtPriceMin)) * 100) : undefined,
        category: p.primaryCategory?.name ?? "", image: p.images[0]?.path,
      }));
      return res.json({
        reply: `✨ Đây là **${matched.label}** tốt nhất tại Lumi Beauty:`,
        products: results,
        followUp: "Click vào sản phẩm để xem chi tiết và mua ngay! 🛒\nBạn có cần tư vấn gì thêm không? 😊",
        state: { step: "free" },
      });
    }

    if (state.step === "budget") {
      const { min, max, label } = parseBudget(msg);
      const products = await queryProducts(state.skinType??"da thường", state.concern??"mụn", min, max);
      if (!products.length) {
        return res.json({
          reply: `Mình chưa tìm được sản phẩm phù hợp ở mức **${label}** cho nhu cầu này. Bạn thử mô tả khác hoặc mở rộng ngân sách nhé!`,
          options: ["Tầm trung", "Dưới 500k", "Cao cấp"],
          state: { step:"budget", skinType: state.skinType, concern: state.concern },
        });
      }
      return res.json({
        reply: `🌟 Tìm được **${products.length} sản phẩm** cho **${state.skinType}** — vấn đề **${state.concern}** — tầm giá **${label}**:`,
        products,
        followUp: "Click vào sản phẩm để xem chi tiết và mua ngay! 🛒\nBạn cần tư vấn thêm không?",
        state: { step:"free" },
      });
    }

    res.json({ reply: "Mình chưa hiểu ý bạn 😅 Bạn cần hỗ trợ gì ạ?", options:["✨ Tư vấn sản phẩm","📞 Liên hệ"], state });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/skin-analysis", async (req, res) => {
  try {
    const { images = {}, userNotes = "", quizAnswers } = req.body || {};
    const report = await analyzeSkinMultiAngle(images, userNotes, quizAnswers);
    return res.json(report);
  } catch (error: any) {
    // SkinAnalysisError mang mã 400 (ảnh không hợp lệ) / 503 (chưa phân tích được) và câu báo cho người dùng
    const status = typeof error?.status === "number" ? error.status : 500;
    if (status >= 500) console.error("Error in /api/skin-analysis route:", error);
    return res.status(status).json({ error: error.message || "Lỗi xử lý soi da AI" });
  }
});

app.listen(PORT, () => {
  console.log(`[API Server] Running at http://localhost:${PORT}`);
});
