# Kiểm tra Chương 1, 2, 3 của BaoCaoDATN.docx

Ngày kiểm tra: 13/11/2026. File kiểm tra: `D:\TTTN\BaoCaoDATN.docx` (sửa lần cuối 07/11/2026). File gốc chưa bị sửa. Bìa, lời cảm ơn, mở đầu, Chương 4 và kết luận không nằm trong phạm vi kiểm tra.

## Kết luận nhanh

- **Chương 1:** từ mục 1.4.3 đến 1.4.11, phần lớn nội dung là phương pháp và kết quả riêng của đề tài. Những phần đó thuộc Chương 2. Chương 1 chỉ nên giữ lý thuyết chung.
- **Chương 2:** phần khảo sát cửa hàng và mẫu hóa đơn trong 2.1.1 thuộc Chương 3. Nhiều thông số huấn luyện ở 2.3 và 2.4 không khớp với code.
- **Chương 3:** gần như trống, chỉ có 1 đoạn và Bảng 3.1. Bảng 3.1 còn mô tả luồng cũ, khi Gemini tự chấm toàn bộ.
- **Đối chiếu với code:** có 18 chỗ sai và 5 tính năng ghi trong báo cáo nhưng không có trong code.
- **Văn phong:** có 20 dấu gạch ngang dài, 26 dấu •, 19 trên 23 tiêu đề cấp 3 viết hoa từng chữ, và hơn 100 từ thổi phồng.

## 1. Mục nằm sai chương

Chương 1 nên giữ những phần sau:

- 1.1, rút gọn
- 1.2 và 1.3
- Phần lý thuyết LLM đa phương thức trong 1.4.1
- Lý thuyết WebRTC trong 1.4.2
- 1.4.7 a) và lý thuyết hệ màu YCrCb
- 1.4.8 a) và b)
- Lý thuyết hệ màu Lab, HSV và toán tử Laplacian
- Lý thuyết RAG nói chung
- 1.5

Các phần còn lại chuyển theo bảng dưới.

| Mục hiện tại | Nội dung | Chuyển sang | Lý do |
| --- | --- | --- | --- |
| 1.1.2, đoạn "Quy trình xử lý đơn hàng và phân quyền" | Vòng đời đơn hàng, phân quyền Admin và Staff | 3.2 Phân tích yêu cầu | Đây là yêu cầu nghiệp vụ của Lumi, không phải lý thuyết |
| 1.2.1, cột "Trường hợp sử dụng" của Bảng 1.1 | Gán trang nào dùng SSR, CSR | 3.7 Kiến trúc hệ thống | Lý thuyết chỉ cần 3 cột đầu |
| 1.4.1, đoạn P216 đến P218 và cột "Đánh giá ứng dụng" của Bảng 1.2 | Hai phân hệ của đề tài, lý do chọn Gemini | 2.1.2 (lý do chọn) và 3.2 | Mô tả hệ thống của đề tài |
| 1.4.2, đoạn 3 góc chụp và khung oval | Cách thu ảnh của đề tài | 2.2.2 b) hoặc 3.8 Thiết kế giao diện | Thiết kế riêng của đề tài |
| 1.4.3, toàn bộ (Bảng 1.3, Hình 1.2, Hình 1.4) | Phương pháp soi da 3 góc | 2.1.2 | Phương pháp đề xuất. Nội dung còn mô tả bản cũ, khi Gemini tự chấm 6 chỉ số |
| 1.4.4, toàn bộ (Hình 1.3) | Thuật toán gợi ý chu trình skincare | 2.1.2 c) | Thuật toán của đề tài |
| 1.4.5, toàn bộ | AI Auto-Tagging cho kho ảnh | Xóa | Không có trong code (xem mục 3) |
| 1.4.6, toàn bộ (Hình 1.5) | Kiến trúc Hybrid của Lumi | Gộp vào 2.1.2 | 2.1.2 đang kể lại đúng nội dung này |
| 1.4.7 b) và phần ngưỡng 55%, faces.py trong c) | Cách cắt 4 vùng ROI của đề tài | 2.2.2 c) | Giữ ở Chương 1 phần lý thuyết YuNet và YCrCb |
| 1.4.8 c), d), Bảng 1.4, Hình 1.8 | Hai mô hình, dữ liệu, độ chính xác | 2.3 và 2.4 | Kết quả huấn luyện không phải lý thuyết |
| 1.4.9, toàn bộ (Bảng 1.5, Hình 1.9) | 5 chỉ số của skin_metrics.py | 2.1.2 b) | Giữ ở Chương 1 lý thuyết hệ màu và Laplacian, không nói về file code |
| 1.4.10, toàn bộ (Bảng 1.6, Hình 1.10) | Trọng số trộn, điểm da, tuổi da | 2.2.2 e) | Thuật toán đề xuất |
| 1.4.11 a), b), c) (Bảng 1.7, Hình 1.11) | 6 ý định, hàm searchProductsForRAG | 2.1.2 (phương pháp chatbot) hoặc 3.5 | Giữ ở Chương 1 lý thuyết RAG chung |
| 1.6, đoạn 2 | Nhắc lại độ chính xác 90,6% | Bỏ | Kết quả đã có ở 2.4.3 |
| 2.1.1, đoạn P381 đến P386 (Hình 2.1, Hình 2.2) | Cơ cấu tổ chức cửa hàng, mẫu hóa đơn | 3.1 Khảo sát hiện trạng | Khảo sát nghiệp vụ là bước phân tích hệ thống |
| 2.5.1, các dòng web của Bảng 2.4 (Next.js, React, Tailwind, Lucide, JOSE, Resend, Docker) | Công cụ làm website | 3.7 hoặc Chương 4 | 2.5 chỉ cần công cụ chạy phần AI |
| 2.5.2 | Luồng 6 bước | Rút gọn, chỉ giữ thời gian chạy từng bước | 2.1.2, 2.2.2 và 2.5.2 kể cùng một luồng 3 lần |

## 2. Khung đề xuất cho Chương 3

Mục 1.5 và đoạn cuối 2.6 nói rằng Chương 3 sẽ có BFD, DFD, Use Case, Activity, Sequence, ERD và chuẩn 3NF. Hiện chưa có sơ đồ nào trong số đó. Khung dưới đây dựa trên code hiện có.

1. **3.1 Khảo sát hiện trạng:** chuyển từ 2.1.1 sang (cơ cấu tổ chức, mẫu hóa đơn).
2. **3.2 Phân tích yêu cầu:**
    - Tác nhân: khách vãng lai, khách hàng, quản trị viên. Code chỉ có 2 vai trò là `customer` và `admin`.
    - Yêu cầu chức năng và yêu cầu phi chức năng.
3. **3.3 Mô hình chức năng:** BFD, DFD mức ngữ cảnh và mức 1.
4. **3.4 Use Case và đặc tả**, gồm các chức năng:
    - Đặt hàng, gồm cả đặt hàng ngay trong chatbox
    - Soi da và chatbot tư vấn
    - Quản lý sản phẩm và biến thể, đơn hàng, mã giảm giá, kho ảnh
5. **3.5 Sơ đồ Activity và Sequence:**
    - Soi da: Next.js gọi Express, Express gọi FastAPI, rồi gọi Gemini, cuối cùng truy vấn PostgreSQL.
    - Chatbot: luồng phân loại ý định, tìm sản phẩm, rồi sinh câu trả lời.
6. **3.6 Thiết kế CSDL:** ERD vẽ từ `backend/prisma/schema.prisma`, gồm 26 bảng: User, Category, Tag, Product, ProductVariant, ProductImage, MediaAsset, Cart, CartItem, Wishlist, WishlistItem, Order, OrderItem, OrderMeta, Address, Coupon, CouponUsage, Review, Banner, Post, Page, Setting, CategoryProduct, ProductTag, PasswordResetToken, EmailVerificationToken.
7. **3.7 Kiến trúc hệ thống và thiết kế API.**
8. **3.8 Thiết kế giao diện.**

Bảng 3.1 cũng phải sửa bước 2. Hiện bảng ghi "Gemini Multi-Vision phân tích loại da, điểm số, tuổi da". Luồng thật là: YuNet cắt vùng da, hai mô hình ConvNeXt chấm điểm, skin_metrics.py đo 5 chỉ số, backend trộn kết quả, cuối cùng Gemini viết nhận xét và đoán tuổi nhìn từ ảnh.

## 3. Nội dung sai so với code

| # | Vị trí | Báo cáo viết | Code thực tế | Kiểm tra ở |
| --- | --- | --- | --- | --- |
| 1 | 1.4.10 a), 2.1.2, 2.2.2 e), 2.5.2, Bảng 1.6 | Luôn trộn 70% ConvNeXt với 30% độ bóng và độ sần | Chỉ trộn khi dùng model cũ. Model v3 có đầu ra mức dầu (oilScore) nên bỏ bước trộn. Lý do: trên 141 ảnh người Việt, độ bóng đo được không phân biệt được da dầu với da khô (46 so với 52,9) | `skinModelService.ts` dòng 332 đến 355 |
| 2 | Toàn bộ báo cáo | Không nhắc | Model loại da v3 có thêm đầu ra mức dầu theo thang 0 đến 4 (file `skin_type_oil.pt`): 0 khô, 1 hỗn hợp thiên khô, 2 thường, 2,5 thường thiên dầu nhẹ, 3 hỗn hợp thiên dầu, 4 dầu | `models/skin_type.json` |
| 3 | 1.4.10 b), Bảng 1.6 | overallScore = 100 trừ trung bình mức tổn thương, có 4 trọng số | Trung bình có trọng số của 6 điểm: Mụn 1,4; Nám 1,2; Nếp nhăn 1,0; Đỏ da 1,0; Dầu thừa 0,7; Bề mặt và lỗ chân lông 0,6 | `skinModelService.ts` dòng 207 đến 217 |
| 4 | 1.4.10 b), công thức (1.19), Bảng 1.6 | Tuổi da = tuổi Gemini + Δage, Δage từ 0 đến 12 năm, hệ số α, β, γ | Chỉ tính phần xác suất vượt 25%. Nếp nhăn cộng tối đa 2,25 năm. Đốm nâu cộng tối đa 1 năm và chỉ tính khi tuổi nhìn từ ảnh từ 30 trở lên. Da sần cộng tối đa 1 năm. Thực tế cộng tối đa khoảng 4,25 năm | `skinModelService.ts` dòng 222 đến 265 |
| 5 | 1.4.10 b) | Không nhắc sai số | Trên 139 ảnh người Việt có tuổi thật, Gemini đoán tuổi sai trung bình 5,1 năm, còn tuổi da sai trung bình 5,0 năm. Nên ghi vào phần hạn chế | Chú thích trong `skinModelService.ts` |
| 6 | 1.4.8 d), 2.2.2 d) | Không nhắc | Backend chỉ báo "đỏ da" khi xác suất từ 0,7 trở lên. Lý do: trên ảnh người Việt, model gần như không phân biệt được đỏ da (AUC 0,538) | `conditions.json`, `skinModelService.ts` dòng 99 đến 104 |
| 7 | 1.4.11 a) | analyzeUserIntent "sử dụng mô hình ngôn ngữ lớn" để phân loại ý định | Ý định được phân loại bằng luật từ khóa chạy cục bộ, không gọi LLM. Gemini chỉ được gọi 1 lần, ở bước sinh câu trả lời | `geminiService.ts` dòng 39 và 284 đến 395 |
| 8 | 2.3.2 | Mọi ảnh huấn luyện đều qua YuNet để cắt 4 vùng ROI | Model loại da cắt cả khuôn mặt. Model tình trạng da không cắt mặt (face_crop = false). Dữ liệu của model này lấy từ bộ SKIN_PROJECT_CLEANED2, lọc ảnh trùng bằng pHash và lọc ảnh tay chân bằng CLIP | `skin_type.json`, `conditions.json`, `prepare_conditions.py` |
| 9 | 2.3.2 | Xoay ±15°, cắt 0,85 đến 1,0, giữ nguyên Hue | Xoay 10°, cắt 0,7 đến 1,0, ColorJitter có đổi hue 0,02 | `train.py` dòng 270 đến 278 |
| 10 | 2.3.3 | Chia 80/10/10 theo nhóm người | Model loại da dùng tập chia sẵn theo thư mục, tập test 200 ảnh. Model tình trạng da chia 70/15/15 theo từng lớp sau khi gộp ảnh trùng, tập test 319 ảnh | `skin_type.json`, `conditions.json`, `prepare_conditions.py` |
| 11 | 2.4.1 | Tầng cuối: Global Average Pooling, LayerNorm, Dropout 0,3, Linear, Softmax | Giữ nguyên tầng cuối của torchvision (LayerNorm2d, Flatten, Linear), chỉ thay lớp Linear. Không có Dropout 0,3. Softmax chỉ áp lúc suy luận | `train.py`, hàm build_model |
| 12 | 2.4.2, Bảng 2.3 | AdamW weight_decay 0,01; CosineAnnealingLR; đóng băng 2 tầng đầu; EarlyStopping patience 7; 30 epoch | AdamW weight_decay 0,05; OneCycleLR; CrossEntropy có trọng số theo lớp và label smoothing 0,1; không đóng băng tầng nào; không có EarlyStopping, chỉ giữ epoch có val_acc cao nhất. Model tình trạng da chạy 8 epoch, tốt nhất ở epoch 4 | `train.py` dòng 296 đến 340, `conditions.json` |
| 13 | Bảng 2.3 | Batch 32 (pha 1), 16 (pha 2) | Theo ghi chú phiên làm việc trước, lần fine-tune ảnh người Việt chạy batch 12, tắt AMP trên GTX 1650. Script fine-tune không còn trong repo, nên cần kiểm lại lr và số epoch của pha 2 | Ghi chú phiên trước |
| 14 | 2.4.3 b) | Loss "đi ngang ổn định đến epoch 30" | Model tình trạng da chỉ chạy 8 epoch. Cần kiểm tra Hình 2.7 và 2.8 được vẽ từ log nào | `conditions.json` |
| 15 | 1.4.6, 1.4.8, 2.4.3 | "Tối ưu hóa chuyên biệt cho làn da người Việt" | Kiểm tra chéo 5 phần trên ảnh người Việt cho kết quả như sau. Loại da đúng 53,9%, bằng mức trước khi fine-tune. Tình trạng da: AUC mụn tăng từ 0,76 lên 0,82, thâm từ 0,52 lên 0,65, nếp nhăn từ 0,57 lên 0,76; đỏ da không tăng (0,558 xuống 0,538). Hai con số 77% và 90,6% là kết quả trên tập test quốc tế | `skin_type.json`, `conditions.json` |
| 16 | Bảng 2.4 | VNPay API 2.1.0; Resend 8.x; Gemini 2.5 Flash-Lite | VNPay đã bị gỡ, chỉ còn COD và chuyển khoản. Resend là bản 6.x. Gemini dùng model chính `gemini-3.1-flash-lite` (đổi ngày 18/11/2026, trước đó là `gemini-flash-lite-latest`), các model dự phòng theo thứ tự là `gemini-2.5-flash-lite`, `gemini-2.5-flash` và `gemini-2.0-flash-lite`. Bảng 2.4 nên ghi "Gemini 3.1 Flash-Lite (dự phòng 2.5 Flash-Lite)" | `frontend/src/lib/orders.ts` dòng 49, `frontend/package.json`, `geminiService.ts` dòng 30 đến 34 |
| 17 | 1.5.3, Bảng 2.4 | Có thực thể SkinAnalysis; PostgreSQL lưu kết quả soi da | Không có bảng lưu kết quả soi da. Lịch sử chat thì có lưu, trong bảng customer_chat_sessions tạo bằng SQL (không khai báo trong schema.prisma) | `backend/prisma/schema.prisma`, `frontend/src/lib/customer-chat.ts` |
| 18 | 2.5.3 | Đánh chỉ mục B-Tree cho status, stockStatus, danh mục, giá | Bảng Product chỉ có chỉ mục trên status, sku, isFeatured, isActive, legacyId, publishedAt | `schema.prisma` dòng 115 đến 120 |

### Tính năng ghi trong báo cáo nhưng không có trong code

| Tính năng | Ghi ở | Thực tế |
| --- | --- | --- |
| AI Auto-Tagging cho kho ảnh | 1.4.5, 3.1 | Không tìm thấy code nào. Bảng MediaAsset không có cột nhãn loại da |
| Biểu đồ Radar 6 chỉ số | 1.4.4 (Hình 1.3), Bảng 1.3 | Không có thành phần Radar trong frontend |
| Vai trò Staff | 1.1.2, 3.1 | Chỉ có `customer` và `admin` |
| Cổng VNPay | Bảng 2.4 | Đã gỡ |
| Lưu kết quả soi da vào CSDL | 1.5.3, Bảng 2.4 | Không có bảng nào lưu kết quả này |

### Báo cáo tự mâu thuẫn

- 1.4.4 ghi chu trình 5 bước. Còn 1.4.10 c), 2.1.2 và 2.2.2 lại ghi chu trình Sáng/Tối 4 bước.
- 1.4.3 và Bảng 1.3 ghi Gemini chấm 6 chỉ số. Từ 1.4.6 trở đi lại ghi điểm số do model và công thức tính, Gemini chỉ viết nhận xét.

### Số liệu chưa có nguồn hoặc chưa đo

| Vị trí | Số liệu | Cần làm |
| --- | --- | --- |
| 1.1.1 | Thương mại điện tử tăng 20% đến 25% mỗi năm | Trích nguồn, ví dụ báo cáo của Bộ Công Thương, có năm |
| Bảng 1.2 | Gemini dưới 1,5 giây; GPT-4o 2 đến 3 giây | Trích nguồn hoặc tự đo. Chú thích trong code ghi gemini-2.5-flash-lite đo được khoảng 1 giây |
| 2.4.3 a) | Đạt khoảng 45% ở epoch đầu, hội tụ sau epoch 18, loss từ 1,25 xuống 0,43 | skin_type.json không lưu lịch sử huấn luyện. Cần đối chiếu với log |
| 2.5.3 | 350 đến 500 ms; 2,0 đến 3,2 giây; dưới 15 ms | Không thấy file đo nào. Cần đo lại và ghi cách đo |
| 2.5.4 | "Triệt tiêu 100% ảo giác", "ngăn chặn hoàn toàn" | Chưa có thí nghiệm. Ghi số câu hỏi đã thử và số câu trả lời sai, hoặc bỏ câu này |

## 4. Vi phạm bộ quy tắc viết

Phạm vi đếm là Chương 1 đến 3, khoảng 18.700 từ. Mã quy tắc theo file `QUY_TAC_VIET_CHONG_VAN_AI.md`.

| Mã | Lỗi | Số lần | Ví dụ trong báo cáo | Cách sửa |
| --- | --- | --- | --- | --- |
| TB1 | Dấu gạch ngang dài "—" | 20 | "Mô hình 1 — Phân loại Loại Da" | Dùng dấu hai chấm hoặc dấu phẩy |
| TB1 | Dấu " – " có cách hai bên | 18 | "Cân bằng dầu – ẩm" | "dầu và ẩm"; khoảng số viết liền "0–100" |
| TB4, TB8 | Dấu • gõ tay và đoạn mở đầu bằng "Nhãn: nội dung" | 26 dấu •, phần lớn đoạn ở 1.1.2, 1.2, 1.3 | "Phòng ngừa lỗi runtime: Phát hiện và..." | Viết thành đoạn văn, hoặc dùng danh sách tự động của Word |
| TB6 | Tiêu đề viết hoa từng chữ | 19 trên 23 tiêu đề cấp 3 | "1.3.3. Phương pháp Chuẩn hóa Cơ sở Dữ liệu 3NF" | "1.3.3. Phương pháp chuẩn hóa cơ sở dữ liệu 3NF" |
| ND1, TV2 | Từ thổi phồng | tối ưu 15, mượt 10, đảm bảo 8, chặt chẽ 8, hiện đại 8, chuyên sâu 7, cốt lõi 6, thông minh 6, hoàn toàn 6, cực nhanh/cực kỳ 6, triệt để 5, mạnh mẽ 4, tuyệt đối 4, vượt trội 3, toàn diện 3 | "các công nghệ Trí tuệ Nhân tạo đỉnh cao" (1.6); "Trái tim nhận dạng hình ảnh" (1.4.8); "tinh hoa kiến trúc" (1.4.8 a) | Thay bằng số liệu, hoặc xóa |
| ND1 | Khẳng định không chứng minh được | khoảng 5 câu | "PostgreSQL là hệ quản trị CSDL mã nguồn mở mạnh mẽ nhất hiện nay"; "Next.js là framework hàng đầu"; Prisma "ngăn chặn triệt để" SQL Injection | Nêu tính năng cụ thể |
| CA1 | "không chỉ... mà còn" | 3 | 1.1.3, 1.4.8 d), 2.1.1 | Câu khẳng định trực tiếp |
| TV3 | "Đồng thời" đầu câu | 5 | 1.4.4, 1.4.11 a) | Bỏ từ nối hoặc gộp câu |
| GD6 | Gọi Gemini là "Bác sĩ Da liễu AI" | 11 | 1.4.10 c), 2.1.2 c) | "phần nhận xét do Gemini sinh". Website bán mỹ phẩm không nên dùng chữ "bác sĩ" hay "chẩn đoán" |
| TV6 | Một đối tượng có nhiều tên | 4 tên | "Lumi AI Skin Diagnostic Lab 3.0", "phân hệ Soi da AI", "hệ thống chẩn đoán da AI đa tầng", "Bác sĩ Da liễu AI" | Chọn một tên, ví dụ "phân hệ soi da" |
| GD5 | Kết luận chương lặp lại nội dung | 1.6, 2.6 | "hệ thống lý thuyết toàn diện làm nền tảng khoa học vững chắc" | Chỉ nêu kết quả có số liệu và việc chuyển sang chương sau |

## 5. Thứ tự sửa đề xuất

1. Sửa 18 chỗ sai so với code và bỏ 5 tính năng không có. Thầy hỏi số liệu là dễ bị bắt lỗi nhất.
2. Chuyển các mục sang đúng chương theo bảng ở phần 1.
3. Viết Chương 3 theo khung ở phần 2. Phần ERD vẽ từ schema.prisma.
4. Quét lại văn phong theo checklist của bộ quy tắc.
