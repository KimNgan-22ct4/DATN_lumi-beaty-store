const { GoogleGenerativeAI } = require("@google/generative-ai");

require("dotenv").config(); // khóa lấy từ backend/.env, không viết thẳng vào code
const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

const MODEL_NAME = "gemini-2.5-flash";

async function test() {
  try {
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: { responseMimeType: "application/json" }
    });

    const chatHistoryStr = "Customer: Tư vấn sản phẩm";
    const message = "Tư vấn sản phẩm";
    const intentData = {
      intent: "product_recommendation",
      skinType: null,
      concern: null
    };
    const productsContext = "- ID: 6153, Name: Tinh chất xịt dưỡng Sen Hậu Giang, Price: 368000đ, Category: Xịt khoáng, Description: Tinh chất xịt dưỡng Sen Hậu Giang...";
    const STORE_POLICIES = "CHÍNH SÁCH VÀ THÔNG TIN CỦA LUMI BEAUTY: ...";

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

    console.log("Generating content...");
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    console.log("RAW TEXT RESPONSE:");
    console.log(text);
    const responseJson = JSON.parse(text);
    console.log("PARSED JSON SUCCESSFULLY:", responseJson);
  } catch (error) {
    console.error("ERROR GENERATING RESPONSE:", error.message || error);
    if (error.stack) console.error(error.stack);
  }
}

test();
