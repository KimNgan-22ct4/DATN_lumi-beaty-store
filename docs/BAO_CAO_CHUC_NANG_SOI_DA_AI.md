# BÁO CÁO MÔ TẢ CHỨC NĂNG VÀ GIẢI PHÁP KỸ THUẬT
## HỆ THỐNG SOI DA & PHÂN TÍCH LÀN DA AI ĐA GÓC MẶT KẾT HỢP CHATBOT GỢI Ý SẢN PHẨM CÁ NHÂN HÓA

---

### MỤC LỤC
1. Giới thiệu tổng quan & Đặt vấn đề
2. Mục tiêu và Phạm vi của Chức năng
3. Yêu cầu Chức năng (Functional Requirements)
4. Quy trình Nghiệp vụ và Luồng Dữ liệu (Workflow & Data Flow)
5. Kiến trúc Kỹ thuật và Thuật toán Gemini AI
6. Mô hình Kết hợp Tương tác 2 chiều với Chatbot
7. Đánh giá Đóng góp và Hiệu quả của Chức năng

---

### 1. GIỚI THIỆU TỔNG QUAN & ĐẶT VẤN ĐỀ

#### 1.1. Bối cảnh thực tế
Trong thương mại điện tử ngành Mỹ phẩm & Chăm sóc da (Skincare), người tiêu dùng gặp nhiều khó khăn trong việc lựa chọn sản phẩm phù hợp. Việc mua sản phẩm không hợp loại da hoặc không đúng tình trạng da (như nám, tàn nhang, mụn, da bóng dầu, nhạy cảm) dẫn đến hiệu quả kém, kích ứng da và giảm niềm tin đối với thương hiệu.

#### 1.2. Hạn chế của các giải pháp hiện tại
- **Tư vấn thủ công**: Tốn thời gian, chi phí nhân sự cao và không hỗ trợ 24/7.
- **Phân tích ảnh đơn lẻ (1 góc mặt)**: Không đánh giá được toàn diện các khu vực da khác nhau (như má trái, má phải - nơi tập trung nhiều mảng nám và đốm tàn nhang).
- **Phản hồi dạng văn bản đơn thuần**: Không cung cấp chỉ số định lượng (điểm sức khỏe da, chỉ số độ ẩm, độ dầu, sắc tố) và không tự động lọc danh mục sản phẩm từ cơ sở dữ liệu.

#### 1.3. Giải pháp đề xuất
Nghiên cứu và phát triển **"Hệ thống Soi Da & Phân Tích Làn Da AI 3 Góc Mặt (Lumi AI Skin Diagnostic Lab)"** kết hợp mô hình thị giác máy tính **Gemini Multi-Vision AI** và **AI Chatbot tư vấn 2 chiều**, cho phép chẩn đoán đa điểm, xuất báo cáo chuẩn y khoa và gợi ý sản phẩm chính xác từ kho hàng.

---

### 2. MỤC TIÊU VÀ PHẠM VI CỦA CHỨC NĂNG

- **Mục tiêu 1**: Hỗ trợ người dùng tải lên tối đa **3 góc mặt** (Mặt chính diện, Má trái, Má phải) để nhận diện diện rộng các đốm sắc tố (Nám, Tàn nhang), mụn, lỗ chân lông và nếp nhăn.
- **Mục tiêu 2**: Tính toán **Điểm sức khỏe làn da (0 - 100)**, **Ước tính tuổi làn da (Skin Age)** và bộ **5 chỉ số phần trăm**: Độ ẩm, Độ dầu, Độ mịn màng, Mức độ sắc tố/Nám, và Độ nhạy cảm.
- **Mục tiêu 3**: Tự động truy vấn và **lọc danh sách sản phẩm phù hợp nhất từ kho dữ liệu PostgreSQL** (`prisma.product`) dựa trên Loại da (Da dầu, Da khô, Da hỗn hợp...) và Tình trạng da.
- **Mục tiêu 4**: Tích hợp **tương tác 2 chiều với AI Chatbot**, cho phép chuyển ngữ cảnh chẩn đoán da từ Báo cáo trực tiếp sang Chatbot để tư vấn và giải đáp thắc mắc chuyên sâu.

---

### 3. YÊU CẦU CHỨC NĂNG (FUNCTIONAL REQUIREMENTS)

#### 3.1. Phân hệ Tiếp nhận Ảnh 3 Góc Mặt (Multi-Angle Photo Capture)
- Cho phép người dùng tải lên hoặc chụp ảnh trực tiếp 3 góc:
  1. *Mặt chính diện (Front View)*: Bắt buộc. Đánh giá vùng trán, mũi (T-zone) và cằm.
  2. *Má trái (Left Profile)*: Tùy chọn. Đánh giá diện tích mảng nám và tàn nhang bên trái.
  3. *Má phải (Right Profile)*: Tùy chọn. Đánh giá đối chiếu độ đồng đều màu da bên phải.
- Cho phép nhập thêm ghi chú cá nhân (ví dụ: *"Da bị rát khi nắng, xuất hiện mảng nám mờ"*).

#### 3.2. Phân hệ Phân tích & Đánh giá Da bằng AI (Gemini Diagnostic Engine)
- **Nhận diện loại da chính**: Da dầu, Da khô, Da hỗn hợp, Da nhạy cảm, Da thường.
- **Chẩn đoán 5 nhóm tình trạng da chuyên sâu**:
  1. *Nám & Sắc tố da (Melasma & Hyperpigmentation)*: Phát hiện mảng nám và sắc tố tích tụ.
  2. *Tàn nhang & Đốm nâu (Freckles & Dark Spots)*: Đánh giá mật độ đốm nâu.
  3. *Mụn & Lỗ chân lông (Acne & Pores)*: Đánh giá mụn viêm, mụn ẩn, lỗ chân lông T-zone.
  4. *Nếp nhăn & Độ đàn hồi (Wrinkles & Elasticity)*: Đánh giá độ săn chắc collagen.
  5. *Độ nhạy cảm & Đỏ rát (Sensitivity & Redness)*: Đánh giá mức độ kích ứng hàng rào bảo vệ da.
- **Mức độ cảnh báo**: Đánh giá theo 4 cấp độ: *Tốt / Nhẹ / Trung bình / Cảnh báo*.

#### 3.3. Phân hệ Báo cáo Chẩn đoán Trực quan (Diagnostic Report UI)
- Hiển thị Bẻ lái Điểm tổng thể (Radial Health Score Chart 0-100) và Tuổi da.
- Biểu đồ tiến trình (Progress Bars) cho 5 chỉ số % (Moisture, Oiliness, Texture, Pigmentation, Sensitivity).
- Bài nhận xét tổng quan chuyên sâu từ Bác sĩ Da liễu AI.
- Phác đồ chăm sóc da Hàng ngày (Skincare Routine) phân biệt rõ **Chu trình Buổi sáng** và **Chu trình Buổi tối**.

#### 3.4. Phân hệ Gợi ý & Lọc Sản phẩm Thông minh (Smart Product Matching & Filtering)
- Tự động thực thi thuật toán RAG (Retrieval-Augmented Generation) tìm kiếm trong kho sản phẩm `prisma.product`.
- Lọc chính xác sản phẩm thuộc danh mục phù hợp (ví dụ: Da dầu mụn + Nám -> Lọc Kem chống nắng kiềm dầu, Serum Arbutin/Tranexamic Acid, Sữa rửa mặt pH 5.5).
- Hiển thị Thẻ sản phẩm với Giá, Giảm giá, Nút *"Thêm vào giỏ"* và Link xem chi tiết.
- Nút *"🔍 Lọc sản phẩm phù hợp trên Cửa hàng"* chuyển hướng tới bộ lọc cửa hàng (`/shop`).

#### 3.5. Phân hệ Kết hợp Tương tác Hai chi tiết với Chatbot (Bi-directional Chatbot Sync)
- **Chiều từ Báo cáo -> Chatbot**: Nút *"💬 Trò chuyện cùng Lumi AI về kết quả này"*.
- **Tự động đóng gói Context**: Khi mở Chatbot từ Báo cáo, dữ liệu chẩn đoán (*Da hỗn hợp thiên dầu, Nám mảng nhẹ, Điểm da 76/100*) tự động nạp vào bộ nhớ hội thoại. Chatbot đóng vai trò bác sĩ tư vấn riêng để tiếp tục đối thoại.

---

### 4. QUY TRÌNH NGHIỆP VỤ VÀ LUỒNG DỮ LIỆU (WORKFLOW & DATA FLOW)

```
[Khách Hàng] 
     │
     ▼ (1. Upload 1-3 ảnh góc mặt + Ghi chú)
[Giao diện /skin-analysis] 
     │
     ▼ (2. HTTP POST /api/skin-analysis)
[Backend Server Express / Next.js API] 
     │
     ├──────────► [Gemini 3.1 Flash Multi-Vision API]
     │                 │ (Phân tích 3 góc ảnh & Trả về JSON Report)
     │ ◄───────────────┘
     │
     ├──────────► [PostgreSQL DB - Prisma ORM]
     │                 │ (Query RAG lọc sản phẩm theo SkinType & Concern)
     │ ◄───────────────┘
     │
     ▼ (3. Trả về kết quả JSON)
[Báo Cáo Chẩn Đoán Trực Quan] ──► (Nút "Trò chuyện về kết quả") ──► [Lumi AI Chatbot Widget]
```

---

### 5. KIẾN TRÚC KỸ THUẬT VÀ CẤU TRÚC ĐỊNH DẠNG DỮ LIỆU

#### 5.1. Cấu trúc dữ liệu Báo cáo Chẩn đoán (JSON Response Schema)
```json
{
  "overallScore": 78,
  "skinAge": 25,
  "skinType": "Da hỗn hợp",
  "skinTypeDetail": "Mô tả vùng T dầu nhẹ, vùng má xuất hiện mảng sắc tố nám mờ...",
  "concerns": ["Nám mờ 2 bên má", "Tàn nhang đốm nhỏ", "Lỗ chân lông cánh mũi"],
  "metrics": {
    "moisture": 62,
    "oiliness": 68,
    "texture": 74,
    "pigmentation": 58,
    "sensitivity": 42
  },
  "conditions": [
    {
      "name": "Nám & Sắc Tố Da",
      "severity": "Nhẹ",
      "score": 65,
      "detail": "Có mảng sắc tố sậm màu dạng nám mờ tích tụ ở khu vực má trên."
    },
    {
      "name": "Tàn Nhang & Đốm Nâu",
      "severity": "Nhẹ",
      "score": 68,
      "detail": "Xuất hiện đốm tàn nhang nhỏ phân bố rải rác dưới tác động ánh nắng."
    }
  ],
  "summary": "Đánh giá tổng quan từ bác sĩ da liễu AI...",
  "routineAdvice": {
    "morning": ["Step 1: Sữa rửa mặt dịu nhẹ", "Step 2: Toner cấp ẩm", "Step 3: Serum Vitamin C", "Step 4: Kem chống nắng SPF50+"],
    "evening": ["Step 1: Tẩy trang sâu", "Step 2: Sữa rửa mặt", "Step 3: Serum đặc trị nám", "Step 4: Kem dưỡng đêm"]
  },
  "recommendedProducts": [
    {
      "id": "102",
      "name": "Serum Dưỡng Sáng Mờ Nám Skin1004 Centella Tone Brightening",
      "price": 385000,
      "comparePrice": 450000,
      "discount": 14,
      "image": "/uploads/product_102.jpg"
    }
  ]
}
```

---

### 6. ĐÁNH GIÁ ĐÓNG GÓP VÀ HIỆU QUẢ CỦA CHỨC NĂNG

1. **Về mặt Trải nghiệm Người dùng (UX)**: Tạo cảm giác tin tưởng, hiện đại và chuyên nghiệp như được soi da tại các Viện da liễu / Spa uy tín.
2. **Về mặt Thương mại Điện tử (Conversion Rate)**: Giúp người dùng loại bỏ sự phân vân khi chọn mỹ phẩm, tăng tỷ lệ chuyển đổi mua hàng (Add-to-cart) và giảm tỷ lệ trả hàng do kích ứng da.
3. **Về mặt Công nghệ (Technical Contribution)**: Ứng dụng thành công AI đa thị giác (Multi-Vision RAG) kết hợp tương tác 2 chiều giữa Web Page và AI Chatbot Agent.

---
*Báo cáo được biên soạn chuẩn cấu trúc phục vụ Báo cáo Đồ án Tốt nghiệp / Đề cương Nghiên cứu Đồ án.*
