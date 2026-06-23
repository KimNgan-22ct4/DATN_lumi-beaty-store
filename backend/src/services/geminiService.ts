import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "../lib/prisma";

// Initialize Gemini client if API key is present
const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Use gemini-1.5-flash as default stable and fast model
const MODEL_NAME = "gemini-1.5-flash";

export function isGeminiConfigured(): boolean {
  return genAI !== null && apiKey.trim() !== "";
}

// Store policies injected as context for policy questions
const STORE_POLICIES = `
CHÍNH SÁCH VÀ THÔNG TIN CỦA LUMI BEAUTY:
1. Giao hàng (Vận chuyển / Ship):
   - Miễn phí vận chuyển (Freeship) cho đơn hàng từ 500.000đ trở lên.
   - Đơn hàng dưới 500.000đ: Phí vận chuyển đồng giá 30.000đ.
   - Thời gian nhận hàng: Từ 2 đến 5 ngày làm việc.
   - Giao nhanh trong 24h áp dụng cho khu vực nội thành TP.HCM và Hà Nội.
2. Đổi trả & Hoàn tiền:
   - Đổi trả sản phẩm trong vòng 7 ngày nếu lỗi từ nhà sản xuất.
   - Hoàn tiền 100% nếu phát hiện hàng không đúng mô tả hoặc hàng giả, hàng nhái. Lumi Beauty cam kết 100% sản phẩm chính hãng có tem mác đầy đủ.
3. Khuyến mãi & Flash Sale:
   - Đang có chương trình giảm giá lên đến 11% cho hàng trăm sản phẩm dưỡng da và trang điểm.
   - Flash Sale hàng tuần diễn ra vào Thứ Sáu và Thứ Bảy.
   - Quà tặng đặc biệt nhân dịp sinh nhật dành riêng cho khách hàng VIP.
4. Liên hệ & Chăm sóc khách hàng:
   - Hotline hỗ trợ miễn phí: 1800-xxxx (làm việc từ 8:00 đến 21:00 hàng ngày).
   - Email: support@lumibeauty.vn.
   - Kênh Zalo OA chính thức: Lumi Beauty Official.
   - Cam kết phản hồi và hỗ trợ giải quyết vấn đề của khách hàng trong vòng 15 phút.
`;

export interface IntentAnalysis {
  intent: "product_recommendation" | "policy_shipping" | "policy_return" | "promotion_info" | "contact_info" | "chitchat";
  skinType: "da dầu" | "da khô" | "da hỗn hợp" | "da nhạy cảm" | "da thường" | null;
  concern: "mụn" | "nám thâm" | "lão hóa" | "khô ráp" | "lỗ chân lông" | "chống nắng" | "trang điểm" | null;
  searchKeywords: string[];
  budgetMin: number | null;
  budgetMax: number | null;
}

// Helper to convert base64 image data for Gemini API
function fileToGenerativePart(base64Data: string) {
  const match = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return {
      inlineData: {
        data: base64Data,
        mimeType: "image/jpeg"
      }
    };
  }
  return {
    inlineData: {
      data: match[2],
      mimeType: match[1]
    }
  };
}

/**
 * Extracts intent, skin parameters, and database search keywords from the chat history
 */
export async function analyzeUserIntent(message: string, history: any[]): Promise<IntentAnalysis> {
  if (!genAI) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" }
  });

  const chatHistoryStr = history
    .slice(-6)
    .map(h => `${h.from === "bot" ? "Lumi AI" : "Customer"}: ${h.text || "[Image/Attached file]"}`)
    .join("\n");

  const prompt = `
Bạn là bộ não phân tích ý định khách hàng của cửa hàng mỹ phẩm Lumi Beauty.
Nhiệm vụ của bạn là phân tích tin nhắn mới nhất và lịch sử chat của khách hàng để trích xuất ý định và các bộ lọc tìm kiếm sản phẩm.

Lịch sử chat gần đây:
${chatHistoryStr}

Tin nhắn mới nhất của khách hàng:
"${message}"

Hãy trả về một đối tượng JSON với các trường sau:
1. "intent": Ý định của khách hàng. Chọn 1 trong các giá trị sau:
   - "product_recommendation" (Nếu họ cần tư vấn sản phẩm, gợi ý mỹ phẩm, hỏi sản phẩm nào dùng tốt, hoặc hỏi mua món đồ cụ thể)
   - "policy_shipping" (Hỏi về phí ship, vận chuyển, giao nhanh, thời gian nhận hàng)
   - "policy_return" (Hỏi về đổi trả, hoàn tiền, hàng giả/hàng nhái)
   - "promotion_info" (Hỏi về khuyến mãi, sale, giảm giá, voucher)
   - "contact_info" (Hỏi hotline, email, giờ mở cửa, cách liên hệ)
   - "chitchat" (Chào hỏi, cảm ơn, tán gẫu hoặc các chủ đề không liên quan)
2. "skinType": Loại da được nhắc tới ("da dầu", "da khô", "da hỗn hợp", "da nhạy cảm", "da thường" hoặc null nếu không nhắc tới).
3. "concern": Vấn đề về da hoặc nhu cầu ("mụn", "nám thâm", "lão hóa", "khô ráp", "lỗ chân lông", "chống nắng", "trang điểm" hoặc null nếu không nhắc tới).
4. "searchKeywords": Mảng chứa tối đa 3 từ khóa sản phẩm cốt lõi tiếng Việt không dấu hoặc có dấu (ví dụ: ["son", "dior"], ["kem chong nang", "skin1004"], ["tay trang"]) dùng để tìm kiếm trực tiếp trong cơ sở dữ liệu. Giữ từ khóa ngắn gọn, bỏ các từ thừa như "tư vấn", "cho mình", "mua", "cần".
5. "budgetMin": Giá tối thiểu khách mong muốn (kiểu số nguyên VND hoặc null).
6. "budgetMax": Giá tối đa khách mong muốn (kiểu số nguyên VND hoặc null).

Chú ý: Trả về ĐÚNG cấu trúc JSON, không kèm thêm text giải thích.
`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return JSON.parse(text) as IntentAnalysis;
  } catch (error) {
    console.error("Error analyzing user intent with Gemini:", error);
    return {
      intent: "chitchat",
      skinType: null,
      concern: null,
      searchKeywords: [],
      budgetMin: null,
      budgetMax: null
    };
  }
}

/**
 * Searches the Prisma database for products using extracted keywords and constraints
 */
export async function searchProductsForRAG(intentData: IntentAnalysis) {
  const { searchKeywords, skinType, concern, budgetMin, budgetMax } = intentData;

  // Build prisma where clause
  const andConditions: any[] = [
    { status: "published" },
    { stockStatus: "instock" }
  ];

  // Price constraints
  if (budgetMin !== null) {
    andConditions.push({ priceMin: { gte: BigInt(budgetMin) } });
  }
  if (budgetMax !== null) {
    andConditions.push({ priceMin: { lte: BigInt(budgetMax) } });
  }

  // Keyword match (across name, slug, excerpt, description)
  if (searchKeywords && searchKeywords.length > 0) {
    const keywordConditions = searchKeywords.map(kw => ({
      OR: [
        { name: { contains: kw, mode: "insensitive" as const } },
        { slug: { contains: kw, mode: "insensitive" as const } },
        { excerpt: { contains: kw, mode: "insensitive" as const } },
        { description: { contains: kw, mode: "insensitive" as const } }
      ]
    }));
    andConditions.push({ AND: keywordConditions });
  }

  // Fallback category mapping for skinTypes and concerns
  // If keywords did not return results, we will try querying based on category mapping
  let products = await prisma.product.findMany({
    where: { AND: andConditions },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      primaryCategory: { select: { name: true, slug: true } }
    },
    orderBy: { isFeatured: "desc" },
    take: 6
  });

  // If no products found, perform a broader search using OR on keywords
  if (products.length === 0 && searchKeywords && searchKeywords.length > 0) {
    const orConditions = searchKeywords.map(kw => ({
      OR: [
        { name: { contains: kw, mode: "insensitive" as const } },
        { slug: { contains: kw, mode: "insensitive" as const } }
      ]
    }));
    
    products = await prisma.product.findMany({
      where: {
        status: "published",
        stockStatus: "instock",
        OR: orConditions
      },
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        primaryCategory: { select: { name: true, slug: true } }
      },
      orderBy: { isFeatured: "desc" },
      take: 6
    });
  }

  return products.map(p => {
    const price = Number(p.priceMin ?? 0);
    const comparePrice = p.compareAtPriceMin ? Number(p.compareAtPriceMin) : undefined;
    const discount = comparePrice && comparePrice > price
      ? Math.round((1 - price / comparePrice) * 100) : undefined;

    // Parse product details or meta to give LLM rich context
    const descriptionClean = p.excerpt || (p.description ? p.description.replace(/<[^>]*>/g, "").slice(0, 200) : "");

    return {
      id: p.id.toString(),
      name: p.name,
      slug: p.slug,
      price,
      comparePrice,
      discount,
      category: p.primaryCategory?.name ?? "",
      image: p.images[0]?.path,
      description: descriptionClean
    };
  });
}

/**
 * Identifies a product or skin issue from an uploaded base64 image
 */
export async function analyzeUploadedImage(base64Image: string): Promise<{
  reply: string;
  options: string[];
  suggestedKeywords: string[];
}> {
  if (!genAI) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" }
  });

  const imagePart = fileToGenerativePart(base64Image);

  const prompt = `
Bạn là chuyên gia soi da và nhận diện mỹ phẩm của Lumi Beauty.
Khách hàng vừa tải lên một bức ảnh (có thể là ảnh chụp sản phẩm skincare/trang điểm hoặc ảnh chụp làn da của họ).

Hãy phân tích hình ảnh này và trả về kết quả dưới dạng JSON có cấu trúc sau:
1. "reply": Tin nhắn phản hồi thân thiện, chuyên nghiệp bằng tiếng Việt.
   - Nếu là ảnh sản phẩm: Nhận diện tên sản phẩm, hãng sản xuất, công dụng chính. Chào đón và hỏi xem họ có muốn mua, tìm sản phẩm tương tự, hoặc tư vấn độ phù hợp không.
   - Nếu là ảnh làn da: Nhận xét sơ bộ (ví dụ: có vết đỏ, mụn viêm, bóng dầu, khô ráp) một cách tế nhị, và đề xuất tư vấn routine khắc phục.
   - Nếu là ảnh khác không liên quan: Nhắc nhở nhẹ nhàng đây là chatbot tư vấn mỹ phẩm.
2. "options": Mảng gồm 3-4 câu gợi ý hành động tiếp theo của khách hàng (ví dụ: ["Sản phẩm này giá bao nhiêu?", "Có hợp cho da dầu mụn?", "Tư vấn routine chăm sóc da"]).
3. "suggestedKeywords": Mảng chứa 1-3 từ khóa sản phẩm thực tế có liên quan đến ảnh (ví dụ: tên thương hiệu hoặc loại sản phẩm như ["skin1004 centella", "kem chong nang"]) để hệ thống tự tìm kiếm sản phẩm đề xuất.

Chú ý: Trả về ĐÚNG cấu trúc JSON, không kèm thêm giải thích ngoài JSON.
`;

  try {
    const result = await model.generateContent([prompt, imagePart]);
    const text = result.response.text();
    return JSON.parse(text);
  } catch (error) {
    console.error("Error analyzing image with Gemini:", error);
    return {
      reply: "Mình đã nhận được ảnh của bạn! 📸\nBạn có muốn biết thêm điều gì về sản phẩm này hay cần tư vấn routine phù hợp không? Nhắn cho mình biết nhé!",
      options: ["Tư vấn phù hợp da dầu mụn", "Cách sử dụng đúng", "Sản phẩm tương tự giá tốt hơn"],
      suggestedKeywords: ["skincare"]
    };
  }
}

/**
 * Synthesizes a beautiful and expert final response using context (policies, matched products, and chat history)
 */
export async function generateChatResponse(
  message: string,
  history: any[],
  intentData: IntentAnalysis,
  matchedProducts: any[]
): Promise<{
  reply: string;
  recommendedProductIds: string[];
  options: string[];
  step: string;
}> {
  if (!genAI) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { responseMimeType: "application/json" }
  });

  const chatHistoryStr = history
    .slice(-8)
    .map(h => `${h.from === "bot" ? "Lumi AI" : "Customer"}: ${h.text || "[Ảnh sản phẩm]"}`)
    .join("\n");

  const productsContext = matchedProducts.length > 0
    ? matchedProducts.map(p => `- ID: ${p.id}, Name: ${p.name}, Price: ${p.price}đ, Category: ${p.category}, Description: ${p.description}`).join("\n")
    : "Không có sản phẩm nào trong kho khớp trực tiếp.";

  const prompt = `
Bạn là Lumi AI — một trợ lý tư vấn sắc đẹp và chăm sóc khách hàng cực kỳ thông minh, khéo léo và giàu kinh nghiệm tại cửa hàng mỹ phẩm chính hãng "Lumi Beauty".
Nhiệm vụ của bạn là trả lời câu hỏi mới nhất của khách hàng một cách thân thiện, sử dụng các icon (🌸, 🧴, 💄, 🛍️...) và định dạng markdown (ví dụ: bôi đậm **tên sản phẩm**).

THÔNG TIN CONTEXT CỦA BẠN:
1. Lịch sử trò chuyện gần đây:
${chatHistoryStr}

2. Tin nhắn mới nhất của khách hàng:
"${message}"

3. Ý định đã được phân tích:
- Intent: ${intentData.intent}
- Skin Type: ${intentData.skinType || "Chưa xác định"}
- Skin Concern: ${intentData.concern || "Chưa xác định"}

4. Danh sách sản phẩm có trong kho của cửa hàng có thể gợi ý (CHỈ GỢI Ý CÁC SẢN PHẨM TRONG DANH SÁCH NÀY, KHÔNG ĐƯỢC TỰ BỊA RA SẢN PHẨM KHÁC):
${productsContext}

5. Chính sách cửa hàng (sử dụng khi khách hỏi về giao hàng, ship, đổi trả, bảo hành, khuyến mãi, liên hệ):
${STORE_POLICIES}

HƯỚNG DẪN TRẢ LỜI:
- Trả lời bằng tiếng Việt, giọng điệu ngọt ngào, chuyên nghiệp, chu đáo như nhân viên tư vấn spa.
- Nếu khách cần tư vấn hoặc giới thiệu sản phẩm (intent "product_recommendation"):
  + Hãy giải thích tại sao sản phẩm đó phù hợp với tình trạng da hoặc nhu cầu của họ.
  + Gợi ý tối đa 3-4 sản phẩm phù hợp nhất có trong danh sách trên. Nêu tên sản phẩm và đặc điểm nổi bật ngắn gọn.
  + Thêm ID của các sản phẩm được chọn vào mảng "recommendedProductIds" trong kết quả JSON để hiển thị thẻ sản phẩm.
- Nếu khách hỏi về chính sách cửa hàng (vận chuyển, đổi trả, sale, liên hệ): Hãy trích xuất thông tin chính xác từ Chính sách cửa hàng đã cung cấp ở trên để trả lời rõ ràng.
- Tạo ra 3-4 câu gợi ý hành động tiếp theo (options) thật tự nhiên, liên quan trực tiếp đến câu trả lời (ví dụ: ["Routine dùng sản phẩm này thế nào?", "Sản phẩm có làm bí da không?", "Xem thêm kem chống nắng"]).

Hãy trả về một đối tượng JSON có cấu trúc như sau:
{
  "reply": "Nội dung câu trả lời của bạn ở định dạng markdown...",
  "recommendedProductIds": ["id1", "id2"], // Mảng các ID sản phẩm (dưới dạng chuỗi) mà bạn đề xuất ở trên. Chỉ lấy ID từ danh sách sản phẩm được cung cấp!
  "options": ["Câu gợi ý 1", "Câu gợi ý 2", "Câu gợi ý 3"],
  "step": "free" // giữ nguyên hoặc đổi thành "product_consultation" nếu đang tư vấn sản phẩm cụ thể.
}

Chú ý: Trả về ĐÚNG cấu trúc JSON, không kèm thêm giải thích ngoài JSON.
`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const responseJson = JSON.parse(text);

    return {
      reply: responseJson.reply || "Lumi AI luôn sẵn lòng hỗ trợ bạn! Bạn cần tư vấn thêm điều gì ạ? 💕",
      recommendedProductIds: responseJson.recommendedProductIds || [],
      options: responseJson.options || ["Tư vấn sản phẩm", "Chính sách ship", "Khuyến mãi hot"],
      step: responseJson.step || "free"
    };
  } catch (error) {
    console.error("Error generating response with Gemini:", error);
    return {
      reply: "Xin lỗi bạn, kết nối của Lumi AI đang gặp chút gián đoạn. Bạn có thể hỏi lại hoặc liên hệ hotline 1800-xxxx để được hỗ trợ tức thì nhé! 💖",
      recommendedProductIds: [],
      options: ["Tư vấn lại", "Liên hệ hotline", "Về trang chủ"],
      step: "free"
    };
  }
}
