# Kiểm tra: đoạn nào trong Mở đầu, Chương 1–3 chưa giống người viết

Ngày kiểm tra: 13/11/2026. File kiểm tra: `D:\TTTN\BaoCaoDATN_sua_chuong_1_2_3.docx`. Chưa sửa gì trong file.

Phạm vi: phần Mở đầu và Chương 1–3, gồm 188 đoạn văn và khoảng 8.800 từ. Không tính công thức, bảng, chú thích hình. Chương 4 không kiểm tra.

## Kết luận nhanh

- **Ít rủi ro nhất:** Mở đầu và phần lớn Chương 2. Các đoạn này có chuyện thật khi làm đề tài: rò rỉ dữ liệu Roboflow làm điểm từ 89,3% rớt còn 33–38%, GPU GTX 1650 ra NaN, thử che watermark, Gemini đoán sai tuổi theo từng nhóm tuổi. Văn có số liệu cụ thể, có lý do, có thất bại là kiểu máy dò khó gắn cờ.
- **Nhiều rủi ro nhất:**
  - Chương 1, ở các mục 1.2, 1.3, 1.4: đoạn nào cũng mở bằng "X là…", giọng giống sách giáo khoa hoặc Wikipedia.
  - Kết luận của cả ba chương.
  - Các câu dẫn hình, bảng ở Chương 3.
- **Bảy dấu hiệu lặp lại nhiều nhất** liệt kê ở bảng dưới.

## Lưu ý về máy dò AI

- Không có cách nào bảo đảm một đoạn văn qua được máy dò. GPTZero, Turnitin, ZeroGPT đều có tỉ lệ sai đáng kể, nhất là với tiếng Việt. Văn do người viết vẫn có thể bị gắn cờ, văn AI sửa nhẹ vẫn có thể lọt.
- Báo cáo này dựa trên các dấu hiệu trong trang Wikipedia "Signs of AI writing" và file `QUY_TAC_VIET_CHONG_VAN_AI.md`, cộng với đọc tay. Đây là đánh giá về văn phong, không phải kết quả chạy máy dò.
- Phần lớn Chương 1–3 hiện là chữ do Claude viết lại theo code. Cách chắc nhất để văn giống bạn là bạn tự viết lại các đoạn ở mục "Cần sửa trước" bằng lời của mình. Cách này cũng giúp bạn trả lời được khi bảo vệ. Nếu trường có quy định khai báo việc dùng AI, bạn nên làm theo quy định đó.

## Bảy dấu hiệu lặp lại

| # | Dấu hiệu | Số chỗ | Vì sao giống AI | Cách sửa |
|---|---|---|---|---|
| 1 | Câu mở bằng định nghĩa "X là…" nối tiếp nhau | 28 câu, dồn ở Chương 1 | Giọng sách giáo khoa, đoạn nào cũng cùng khuôn "X là A. X có B." | Mở bằng lý do đề tài dùng công nghệ đó, rồi mới giải thích. Ví dụ: "Đề tài chọn Prisma vì…" |
| 2 | Gạch đầu dòng dạng "Nhãn: giải thích" | 29 dòng | Kiểu trình bày đặc trưng của chatbot | Gộp thành 1–2 câu văn xuôi. Chỉ giữ danh sách khi các mục thật sự song song, như 1NF/2NF/3NF |
| 3 | Dấu chấm phẩy và dấu hai chấm dày đặc | 6,4 dấu ";" và 11,1 dấu ":" trên 1.000 từ; Chương 3 có 9,6 dấu ";" | Người Việt viết báo cáo ít dùng dấu ";", AI dùng nhiều để nhồi ý | Tách thành câu riêng, hoặc dùng "và", "còn" |
| 4 | Một câu liệt kê dồn từ 6 thứ trở lên | 16 câu | Liệt kê dài, đều tăm tắp | Chia nhỏ, hoặc chỉ nêu 2–3 thứ quan trọng rồi trỏ tới bảng |
| 5 | Câu dẫn hình, bảng đứng riêng: "Hình X mô tả…", "Bảng X liệt kê…" | 16 câu | Công thức lặp lại ở mọi hình | Gộp vào đoạn bên cạnh và nói điều người đọc nên thấy trong hình |
| 6 | Kết luận chương tóm tắt lại mọi thứ vừa nói | 3 chương | Dấu hiệu "section summaries" trong Wikipedia | Chỉ nêu 2–3 kết quả chính và điều còn hạn chế |
| 7 | Chú thích tiếng Anh trong ngoặc liên tục | 13 đoạn có từ 2 chú thích trở lên | Kiểu "(prompt)", "(temperature)", "(loading)" liên tiếp | Chỉ chú thích lần đầu, bỏ những từ người đọc đã quen |

## Cần sửa trước (rủi ro cao)

| Vị trí | Đoạn bắt đầu bằng | Vấn đề | Gợi ý sửa |
|---|---|---|---|
| 1.6 Kết luận Chương 1 | "Chương 1 trình bày cơ sở lý thuyết cho ba phần…" | Tóm tắt lại cả chương; một câu liệt kê dài 40 từ, dày tên công nghệ | Rút còn 2 câu: chương này chuẩn bị kiến thức gì cho Chương 2 và Chương 3 |
| 2.6 Kết luận Chương 2 | "Chương 2 đề xuất phương pháp phân tích da kết hợp ba nguồn…" | Mở bằng công thức "Chương X đề xuất…"; câu đầu 38 từ | Mở bằng kết quả: "Mô hình tình trạng da đạt 90,6% trên tập test, nhưng trên ảnh người Việt…" |
| 3.9 Kết luận Chương 3 | "Chương 3 khảo sát hiện trạng cửa hàng…" | Liệt kê lại toàn bộ sơ đồ đã vẽ | Nêu điều rút ra từ thiết kế, ví dụ vì sao tách dịch vụ AI riêng |
| 1.2.1 đến 1.2.4 | "Next.js là…", "React là…", "TypeScript là…", "Tailwind CSS là…", "Node.js là…", "Express.js là…" | Sáu mục liền nhau cùng một khuôn định nghĩa | Mỗi mục thêm một câu về cách đề tài dùng nó, ví dụ "Trang soi da dùng Client Component vì phải mở camera" |
| 1.3.1, 1.3.2 | "PostgreSQL là…", "ORM… là…", 3 dòng "Prisma Schema:", "Prisma Migrate:", "Prisma Client:" | Định nghĩa và gạch đầu dòng dạng nhãn | Viết thành một đoạn về việc đề tài dùng Prisma để làm gì |
| 1.4.1 | "Học máy là… Học sâu là… Mô hình ngôn ngữ lớn (LLM) là…" | Ba câu định nghĩa liền nhau, nhịp đều | Bắt đầu từ việc đề tài cần gì ở Gemini, rồi mới giải thích LLM |
| 1.4.5 | 6 dòng "Accuracy:", "Precision…", "Macro F1:", "AUC:", "Ma trận nhầm lẫn:", "Kiểm tra chéo k phần:" | Danh sách định nghĩa kiểu glossary | Giữ dạng bảng 2 cột (chỉ số, ý nghĩa), hoặc chỉ giải thích chỉ số nào khó hiểu như AUC |
| 1.4.7 | "Một hệ thống RAG gồm ba bước: …; …; …" | Ba ý nối bằng dấu chấm phẩy, câu 42 từ | Kể bằng một ví dụ: khách hỏi "kem chống nắng cho da dầu dưới 300k" thì hệ thống làm gì |
| 1.5.2 | 3 dòng "Sơ đồ use case:", "Sơ đồ hoạt động…", "Sơ đồ tuần tự…" | Danh sách nhãn và định nghĩa | Gộp thành 1 câu: dùng sơ đồ nào cho việc gì trong Chương 3 |
| 3.2.3 | 5 dòng "Bảo mật:", "Đặt hàng trong chat:", "Toàn vẹn dữ liệu:", "Giao diện:", "Khả dụng:" | Nhãn kèm dấu ":" và ";" | Đây là chỗ dễ bị nghi nhất ở Chương 3. Nên chuyển thành bảng 2 cột (yêu cầu, cách hệ thống đáp ứng) |
| Chương 3, các câu dẫn hình | "Hình 3.3 phân rã website…", "Hình 3.6 là sơ đồ use case…", "Hình 3.7 mô tả…", "Hình 3.8 mô tả…", "Hình 3.9 mô tả…", "Bảng 3.1 liệt kê…", "Bảng 3.2 tóm tắt…", "Bảng 3.7 liệt kê…, Bảng 3.8 liệt kê…", "Mục này đặc tả ba use case chính…" | 9 câu cùng khuôn, mỗi câu đứng riêng thành đoạn | Thay bằng nhận xét về hình, ví dụ "Trong sơ đồ use case, khách vãng lai làm được gần hết mọi việc; chỉ đánh giá sản phẩm và xem lịch sử đơn mới cần đăng nhập." |

## Nên sửa (rủi ro trung bình)

| Vị trí | Đoạn bắt đầu bằng | Vấn đề |
|---|---|---|
| Mở đầu, mục 2 | "- Xây dựng website bán hàng: xem và tìm kiếm…" và "- Xây dựng trang quản trị để cửa hàng quản lý…" | Một câu liệt kê 10–11 thứ |
| Mở đầu, mục 4 | "- Khảo sát thực tế:", "- Thực nghiệm:" | Nhãn kèm dấu ":" |
| 1.4.4 b | "Mô hình tiền huấn luyện trên ImageNet nhận ảnh 224 × 224…" | Câu 39 từ nhồi cả hai bộ số μ và σ |
| 1.5.3 | "Sơ đồ thực thể liên kết (ERD) biểu diễn dữ liệu ở mức khái niệm: …; …; …" | Dấu ":" kèm chấm phẩy liên tiếp |
| 2.1.2 b | "Ảnh khuôn mặt đi qua mô hình loại da…" | Ba câu đều 24–26 từ, cùng khuôn "X đi qua Y, cho Z" |
| 2.2.2 a | "Khi khởi động, dịch vụ AI (server.py, FastAPI, cổng 8000) nạp một lần…" | Dày tên file |
| 2.2.2 e | "Trọng số w: mụn 1,4; nám và sắc tố 1,2; …" và "Trong đó A là tuổi nhìn từ ảnh; e(p) = …; …" | Một câu 56 từ với 4 dấu chấm phẩy. Nên tách thành bảng nhỏ |
| 2.2.3 c | "Hàm generateChatResponse ghép vào lời nhắc: …" | Liệt kê dồn trong ngoặc |
| 2.3.2 | "Khi huấn luyện, train.py tăng cường dữ liệu bằng…" | Câu 41 từ nhiều tham số; các tham số đã có ở Bảng 2.9 |
| 2.4.2 | "Quá trình gồm hai pha. Pha 1 huấn luyện…; …" | Câu 38 và 46 từ, có chấm phẩy |
| 2.5.1 | "Phía khách cần trình duyệt có camera…; … Phía máy chủ…: …" | Câu 40 từ |
| 3.1 | "Hóa đơn bán hàng của cửa hàng (Hình 3.2) gồm: …" | Câu 45 từ liệt kê các trường |
| 3.6 | "Cột status của bảng Order nhận các giá trị: pending (Chờ xử lý), …" | Chuỗi 6 cặp tiếng Anh, tiếng Việt trong ngoặc; nên đưa vào bảng |
| 3.7 | "Website gồm bốn thành phần chạy riêng (Hình 3.11): Next.js (…), Express (…)…" | Ngoặc lồng trong câu dài 35 từ |
| 2.2, 2.3.1, 2.4.3, 2.5.1 | "Hình 2.1 mô tả…", "Bảng 2.6 thống kê…", "Bảng 2.11 tóm tắt…", "Bảng 2.12 liệt kê…" | Câu dẫn bảng đứng riêng |

## Những phần đọc giống người, nên giữ cách viết

- **2.3.1:** đoạn kể về bộ Roboflow (89,3% là ảo, chia lại chỉ còn 33–38%).
- **2.4.2:** đoạn về GTX 1650 cho loss NaN với float16 nên chuyển sang float32, batch 12.
- **2.4.3:**
  - đoạn mô hình học thuộc tập train từ epoch 2;
  - đoạn che watermark DermNet;
  - đoạn số ảnh báo nhầm mụn giảm từ 78 xuống 5.
- **2.2.2 e:** đoạn Gemini đoán tuổi lệch theo từng nhóm tuổi.
- **Mở đầu:** đoạn mở, mục 1 và đoạn "Cụ thể…".

Các đoạn này có chi tiết chỉ người làm thật mới biết: con số lẻ, lý do, việc làm hỏng rồi sửa. Đó là thứ máy dò và người chấm đều ít nghi.

## Cách tự sửa nhanh

1. Mỗi đoạn định nghĩa ở Chương 1, thêm một câu nói đề tài dùng thứ đó vào việc gì, hoặc từng gặp khó gì với nó.
2. Đổi gạch đầu dòng dạng "Nhãn:" thành văn xuôi hoặc bảng.
3. Mỗi câu có dấu ";" thì tách thành hai câu.
4. Bỏ các câu "Hình X mô tả…". Thay bằng một điều người đọc nên chú ý trong hình.
5. Kết luận chương: viết lại bằng giọng của bạn, chỉ 2–3 câu.
