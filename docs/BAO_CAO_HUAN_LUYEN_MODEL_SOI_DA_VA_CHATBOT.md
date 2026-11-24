# BÁO CÁO HUẤN LUYỆN MODEL
## Phân tích loại da, tình trạng da và chatbot gợi ý sản phẩm — Lumi Beauty

*Cập nhật: 12/11/2026 (thêm mục 6: so sánh ConvNeXt-Tiny với EfficientNet-B0). Mọi con số trong báo cáo lấy từ log và file kết quả của các lần chạy thật trong thư mục `ai-service/` (`models/*.json`, `runs/*/skin_type.json`, `reports/*.json`). Hình minh họa nằm ở `ai-service/reports/`.*

---

### MỤC LỤC
1. Tóm tắt kết quả
2. Tổng quan hệ thống
3. Môi trường và phương pháp huấn luyện chung
4. Model phân loại loại da
5. Model nhận diện tình trạng da
6. So sánh kiến trúc: ConvNeXt-Tiny và EfficientNet-B0
7. Chỉ số đo trực tiếp, điểm da và tuổi da
8. Chatbot gợi ý sản phẩm
9. Hạn chế và hướng phát triển
10. Phụ lục: chạy lại và vị trí file

---

### 1. TÓM TẮT KẾT QUẢ

Hai model đang chạy trên web đều là **ConvNeXt-Tiny** học chuyển giao từ ImageNet, train trên GPU NVIDIA GTX 1650 Max-Q 4 GB. Chatbot không train model riêng mà dùng **Gemini** kết hợp truy vấn sản phẩm trong kho (RAG).

| Thành phần | Phiên bản trên web | Dữ liệu train | Kết quả trên tập test | Kết quả trên ảnh người Việt |
|---|---|---|---|---|
| Loại da (4 lớp + mức dầu 0–4) | v3 (07/11/2026) | 1.600 ảnh + 141 ảnh người Việt | **77,0%**, macro F1 0,762 (200 ảnh) | 53,9% (kiểm tra chéo 5 phần), sai số mức dầu 0,80 |
| Tình trạng da (5 lớp) | vn1 (07/11/2026) | 1.483 ảnh vùng da + 139 ảnh người Việt | **90,6%** (319 ảnh; bản trước 91,2%, macro F1 0,911) | AUC mụn 0,82 · nếp nhăn 0,76 · đốm nâu 0,65 · đỏ da 0,54 |
| Chatbot gợi ý sản phẩm | Gemini Flash-Lite + RAG trên PostgreSQL | không train | chưa có bộ đánh giá định lượng | — |

**So sánh 2 kiến trúc (mục 6).** Train thêm **EfficientNet-B0** trên đúng dữ liệu, tập test và cấu hình của ConvNeXt-Tiny:

| Bài toán | ConvNeXt-Tiny (acc / macro F1) | EfficientNet-B0 (acc / macro F1) |
|---|---|---|
| Loại da (195 ảnh test) | 74,9% / 0,726 | 75,9% / 0,754 |
| Tình trạng da (318 ảnh test) | **91,2% / 0,910** | 89,3% / 0,885 |
| Số tham số · dung lượng · CPU 1 ảnh | 28,6 triệu · 111 MB · 74 ms | **5,3 triệu · 16 MB · 26 ms** |

Ba kết luận chính:
- **Loại da khó hơn tình trạng da.** Trên ảnh lâm sàng/ảnh mặt đã cắt, model đạt 77%; trên selfie người Việt chỉ 53,9% (đoán bừa 4 lớp là 25%). Vì vậy web kết hợp ảnh (75%) với bảng câu hỏi (25%).
- **Tình trạng da đạt hơn 90% trên ảnh lâm sàng**, nhưng giảm rõ trên selfie điện thoại. Thêm 139 ảnh người Việt giúp nhận mụn, nếp nhăn, đốm nâu tốt hơn; đỏ da vẫn yếu nên chỉ báo khi xác suất ≥ 0,7.
- **Con số ban đầu 89% của model loại da là ảo** do rò rỉ dữ liệu trong cách chia của Roboflow. Mọi kết quả sau đó được kiểm tra rò rỉ bằng hash hình ảnh trước khi báo cáo.

---

### 2. TỔNG QUAN HỆ THỐNG

```
[Khách hàng] ── 1–3 ảnh mặt + 5 câu hỏi ──► [Next.js /skin-analysis]
                                                   │
                                                   ▼
                                     [Express backend /api/skin-analysis]
                                                   │
        ┌──────────────────────────────────────────┼──────────────────────────────┐
        ▼                                          ▼                              ▼
[ai-service Python, POST /predict]        [Gemini Flash-Lite]             [PostgreSQL (Prisma)]
  YuNet: khuôn mặt + 5 điểm mốc            - nhận xét, chu trình           tìm sản phẩm theo
  ├─ cắt mặt → model LOẠI DA (+ mức dầu)    chăm sóc, từ khóa sản phẩm     từ khóa (RAG)
  ├─ cắt trán/má trái/má phải/cằm          - đoán tuổi nhìn từ ảnh
  │     → model TÌNH TRẠNG DA từng vùng
  └─ đo 5 chỉ số trên ảnh (bóng, đỏ, sần, không đều màu, đốm tối)
        │
        ▼
[Backend gộp: ảnh 75% + câu hỏi 25% → loại da; xác suất tình trạng → điểm 0–100; tuổi da]
        │
        ▼
[Báo cáo da: điểm, loại da chi tiết, 5 chỉ số, tình trạng theo vùng, tuổi da, sản phẩm gợi ý]

[Chatbot /api/chat] ── Gemini phân tích ý định → Prisma tìm sản phẩm → Gemini viết câu trả lời
                    └─ Gemini lỗi/không có key → chatbot theo luật (từ khóa)
```

- Service AI: `ai-service/server.py` (FastAPI, cổng 8000), backend gọi qua biến `SKIN_AI_URL`. Nếu service không chạy, trang soi da vẫn hoạt động nhưng không có kết quả từ model (`aiAvailable = false`).
- Mã kết hợp kết quả: `backend/src/services/skinModelService.ts`, `skinQuiz.ts`, `geminiService.ts`.

---

### 3. MÔI TRƯỜNG VÀ PHƯƠNG PHÁP HUẤN LUYỆN CHUNG

#### 3.1. Môi trường
- Phần cứng: NVIDIA GeForce GTX 1650 Max-Q 4 GB.
- Thư viện: PyTorch 2.5.1 + CUDA 12.1, torchvision, OpenCV (YuNet phát hiện mặt), FastAPI.
- Script train: `ai-service/train.py` (dùng chung cho cả 2 model).

#### 3.2. Cấu hình train
| Thành phần | Giá trị |
|---|---|
| Kiến trúc | ConvNeXt-Tiny (pretrained ImageNet), ảnh 224×224, chuẩn hóa mean/std ImageNet |
| Tối ưu | AdamW, learning rate 1e-4, weight decay 0,05 |
| Lịch learning rate | OneCycleLR, 10% bước đầu khởi động |
| Hàm loss | Cross-Entropy có trọng số theo số ảnh mỗi lớp, label smoothing 0,1 |
| Tăng cường dữ liệu | RandomResizedCrop (tỉ lệ 0,7–1,0), lật ngang, ColorJitter; tùy chọn `--phone-aug` mô phỏng ảnh điện thoại (jitter mạnh hơn, mờ, nén) |
| Số epoch | 8–12, chọn epoch có độ chính xác validation cao nhất |
| Đánh giá | TTA lật ngang (trung bình dự đoán ảnh gốc và ảnh lật) |
| Batch / độ chính xác số | batch 24 với AMP float16; từ 11/2026 dùng `--no-amp --batch 12` |

Lưu ý phần cứng: GTX 1650 cho kết quả NaN khi train ConvNeXt bằng float16 (AMP) ở batch 16, trong khi float32 chạy bình thường. Các lần train từ 04/11/2026 dùng float32, batch 12; `train.py` tự dừng khi loss không hợp lệ.

#### 3.3. Chống rò rỉ dữ liệu
Rò rỉ là khi một ảnh (hoặc bản sửa của nó) có ở cả tập train và tập test; model chỉ cần nhớ là đoán đúng, làm điểm đẹp hơn thực tế.
- So sánh ảnh bằng **perceptual hash (pHash)**, coi là trùng khi khoảng cách Hamming ≤ 10, có so cả bản lật ngang.
- Dữ liệu Roboflow: nhóm các bản augment theo tên ảnh gốc (`xxx_jpg.rf.<mã>`) và chia theo ảnh gốc.
- Dữ liệu có nhiều ảnh của cùng một người (ACNE04, ảnh người Việt): chia theo **từng người**, một người chỉ nằm ở một phần.
- Tập valid chỉ dùng chọn epoch, tập test chỉ dùng chấm điểm; model không học từ hai tập này.

Kết quả kiểm tra (`data_summary.py`, `verify_leakage.py`):

| Model | Trùng trong train | Rò rỉ sang test | Độ chính xác: báo cáo → bỏ ảnh rò rỉ |
|---|---|---|---|
| Loại da (dataset chính) | 56 / 1.600 (3,5%) | 15 / 200 (7,5%) | 74,9% → 75,1% |
| Tình trạng da v1 | 26 / 1.483 (1,8%) | 13 / 319 (4,1%) | 91,2% → 91,2% |

Bỏ toàn bộ ảnh rò rỉ khỏi tập test thì độ chính xác không giảm, nên con số báo cáo không bị phóng đại.

![Ảnh trùng và rò rỉ](../ai-service/reports/bao_cao_cu/19_duplicates_leakage.png)

---

### 4. MODEL PHÂN LOẠI LOẠI DA

#### 4.1. Bài toán
Phân loại ảnh khuôn mặt vào 4 nhóm: **hỗn hợp (combination), khô (dry), thường (normal), dầu (oily)**. Từ v3, model có thêm đầu ra **mức dầu 0–4** để hiển thị loại da chi tiết.

Tiêu chí gắn nhãn ảnh người Việt dùng 8 nhãn chi tiết, gom về 4 nhóm và thang mức dầu:

| Mức dầu | Nhãn chi tiết | Nhóm |
|---|---|---|
| 0 | Da khô / Da khô nhạy cảm (không bóng, lì/xỉn, lỗ chân lông rất nhỏ) | Khô |
| 1 | Hỗn hợp thiên khô (mũi hơi dầu, má khô) | Hỗn hợp |
| 2 | Da thường | Thường |
| 2,5 | Thường đến hỗn hợp thiên dầu nhẹ (chỉ chóp mũi/giữa trán hơi ẩm dầu) | Thường |
| 3 | Hỗn hợp thiên dầu (trán, mũi, cằm, má trong bóng; má ngoài ít bóng) | Hỗn hợp |
| 4 | Da dầu / Da dầu nhạy cảm (má bóng như trán và mũi, lỗ chân lông to) | Dầu |

"Nhạy cảm" là tình trạng đi kèm (đỏ, kích ứng), không phải nhóm riêng; trên web, chữ "nhạy cảm" được thêm vào tên loại da khi chỉ số nhạy cảm ≥ 60.

#### 4.2. Dữ liệu
| Bộ dữ liệu | Số ảnh | Dùng cho |
|---|---|---|
| Roboflow Universe "Skin Type" (CC BY 4.0) | 4.093 ảnh (1.693 ảnh gốc) | phiên bản 1, thí nghiệm gộp |
| `dataset_skintype_vit_final_crop` (mặt đã cắt, cân bằng 4 lớp) | 2.000 ảnh: train 1.600 · valid 200 · test 200 (mỗi lớp 400/50/50) | phiên bản 2, 3 |
| Ảnh selfie người Việt do tác giả tự gắn nhãn | 141 ảnh | bổ sung cho phiên bản 3 |

#### 4.3. Quá trình qua các phiên bản

**Phiên bản 1 (10/10/2026) — dataset Roboflow.** Lần train đầu đạt 89,3% trên tập test của Roboflow. Kiểm tra cho thấy 322/372 ảnh gốc của tập test có bản augment (xoay, đổi sáng) nằm trong tập train. Chia lại theo ảnh gốc (70/15/15) thì mọi phương pháp chỉ đạt 33–38%:

| Phương pháp | Test acc | Macro F1 | Ghi chú |
|---|---|---|---|
| MobileNetV3-Small, chia Roboflow | 89,3% | 0,870 | ảo, do rò rỉ |
| MobileNetV3-Small, chia theo ảnh gốc | 33,3% | 0,322 | 246 ảnh test |
| ConvNeXt-Tiny + cắt mặt | 34,6% | 0,324 | 246 ảnh test |
| ConvNeXt đặc trưng cố định + phân loại tuyến tính | 35,0% | 0,336 | |
| Đặc trưng cố định + cắt mặt + tuyến tính | 38,2% | 0,367 | |
| Gemini 3.1 Flash-Lite (temperature 0) | 38,3% | 0,361 | 60 ảnh (15/lớp) |
| Đoán ngẫu nhiên | 25,0% | — | mốc so sánh |

Validation đứng yên quanh 30–35% trong khi train lên gần 100%, tức model học thuộc ảnh chứ không học được đặc trưng da. Đo độ bóng trực tiếp cũng cho thấy ảnh nhãn "dầu" (55,0) bóng ngang ảnh nhãn "khô" (55,4): **giới hạn nằm ở nhãn của dataset** (nhiều ảnh quảng cáo, trang điểm), không phải ở model.

![So sánh phương pháp phiên bản 1](../ai-service/reports/bao_cao_cu/06_method_comparison.png)

**Phiên bản 2 (24/10/2026) — dataset mới.** Train trên `dataset_skintype_vit_final_crop`, 12 epoch, epoch tốt nhất là 2: val 72,5%, **test 74,9%**, macro F1 0,726 (195 ảnh test sau khi loại 5 ảnh gần trùng).

Ma trận nhầm lẫn v2 (hàng = nhãn thật, cột = dự đoán):

| Thật \ Dự đoán | Hỗn hợp | Khô | Thường | Dầu | Recall |
|---|---|---|---|---|---|
| Hỗn hợp | **42** | 1 | 1 | 6 | 84% |
| Khô | 0 | **46** | 1 | 2 | 94% |
| Thường | 10 | 11 | **17** | 9 | 36% |
| Dầu | 7 | 1 | 0 | **41** | 84% |

Model phân biệt tốt khô, dầu, hỗn hợp nhưng hay nhầm da thường sang loại khác. Trên 8 selfie người Việt chỉ đúng 3/8.

**Thí nghiệm gộp Roboflow (24/10/2026, không đưa lên web).** Lọc 4.093 ảnh Roboflow (bỏ ảnh không thấy mặt, ảnh trùng, ảnh trùng valid/test) còn 1.060 ảnh, thêm vào train (2.660 ảnh). Test tăng lên 77,4% (test sạch 78,4%) nhưng selfie người Việt giảm từ 4/8 xuống 2/8 → giữ model cũ.

![Thí nghiệm gộp Roboflow](../ai-service/reports/bao_cao_cu/20_roboflow_merge.png)

**Phiên bản 3 (07/11/2026) — đang dùng.** Fine-tune từ v2 trên **đủ 1.600 ảnh cũ + 141 ảnh người Việt**, thêm đầu ra hồi quy mức dầu 0–4 (`models/skin_type_oil.pt`). Dữ liệu người Việt được dùng để *bổ sung* chứ không thay dữ liệu cũ: các thử nghiệm trước chỉ ôn lại 400 ảnh cũ thì model quên kiến thức cũ.

| Chỉ số | v2 | v3 |
|---|---|---|
| Test acc (200 ảnh test cũ) | 75,5% | **77,0%** |
| Macro F1 | 0,726 | **0,762** |
| Ảnh người Việt, kiểm tra chéo 5 phần — accuracy | 53,9% | 53,9% |
| Ảnh người Việt — macro F1 | — | 0,539 |
| Ảnh người Việt — sai số mức dầu (MAE, thang 0–4) | — | 0,80 |

Ghi chú: số 75,5% của v2 lấy từ `models/skin_type.json` (chấm trên 200 ảnh test); mục 4.3 ghi 74,9% là kết quả trên 195 ảnh sau khi loại 5 ảnh gần trùng.

v3 tốt hơn trên tập test cũ và giữ nguyên độ chính xác 4 nhóm trên ảnh người Việt, đồng thời cho thêm mức dầu để hiển thị tên chi tiết (ví dụ "Da hỗn hợp thiên dầu"). Sai số mức dầu 0,80 nghĩa là trung bình lệch chưa tới một bậc trên thang 0–4.

#### 4.4. Cách dùng kết quả loại da trên web
1. **Ảnh**: xác suất 4 lớp của model (trung bình các ảnh, có TTA). Với model cũ không có mức dầu, xác suất được trộn 30% với tín hiệu độ bóng/độ sần đo trên ảnh; với v3 thì không trộn, vì trên 141 ảnh người Việt số đo độ bóng không phân biệt được da dầu (46) và da khô (52,9).
2. **Bảng 5 câu hỏi** (`skinQuiz.ts`): sau rửa mặt, giữa trưa, lỗ chân lông, bong tróc, độ nhạy cảm. Mỗi đáp án cộng 1–2 điểm cho một loại da, hòa điểm thì ưu tiên câu "giữa trưa".
3. **Kết hợp**: ảnh 75% + câu hỏi 25%; không có câu trả lời thì dùng 100% ảnh; không có ảnh hợp lệ hoặc service không chạy thì dùng câu hỏi.
4. **Độ dầu hiển thị** lấy từ mức dầu của model v3 nếu có.

---

### 5. MODEL NHẬN DIỆN TÌNH TRẠNG DA

#### 5.1. Bài toán
Phân loại vùng da vào 5 lớp: **mụn (acne), đốm nâu (dark_spots), bình thường (normal), đỏ da (redness), nếp nhăn (wrinkles)**. Trên web, model chấm riêng từng vùng trán, má trái, má phải, cằm và báo vùng có xác suất cao nhất.

#### 5.2. Dữ liệu và lọc dữ liệu
Nguồn chính: `SKIN_PROJECT_CLEANED2` (ảnh lâm sàng, nhiều ảnh từ DermNet), 8.823 ảnh. Các bước lọc (`prepare_conditions.py`):
- Bỏ ảnh trùng và gần trùng bằng pHash (Hamming ≤ 8).
- Bỏ ảnh tay, chân, lưng bằng CLIP (model hiểu ảnh theo mô tả chữ).
- Bỏ ảnh augment sẵn (chỉ là bản biến dạng của ảnh gốc).

Kết quả: mụn 457, đốm nâu 248, bình thường 400, đỏ da 611, nếp nhăn 405 ảnh, chia 70/15/15 theo từng lớp → **train 1.483 · valid 319 · test 319**.

![Các bước lọc dữ liệu tình trạng da](../ai-service/reports/bao_cao_cu/10_v2_data_funnel.png)

#### 5.3. Phiên bản 1 (24/10/2026)
8 epoch, epoch tốt nhất là 4: val 91,8%, **test 91,2%**, macro F1 0,911.

| Tình trạng | Số ảnh test | Precision | Recall | F1 |
|---|---|---|---|---|
| Mụn | 69 | 84% | 86% | 0,85 |
| Đốm nâu | 37 | 92% | 89% | 0,90 |
| Bình thường | 59 | 94% | 98% | 0,96 |
| Đỏ da | 92 | 96% | 92% | 0,94 |
| Nếp nhăn | 61 | 90% | 90% | 0,90 |

Nhầm nhiều nhất giữa mụn và đỏ da (rosacea cũng có nốt đỏ: 7 ảnh đỏ da bị đoán là mụn).

![Ma trận nhầm lẫn phiên bản 2](../ai-service/reports/bao_cao_cu/12_v2_confusion_matrices.png)

**Kiểm tra "đường tắt".** Nhiều ảnh bệnh có watermark DermNet ở giữa. Che viền (chỉ còn vùng da giữa) vẫn đạt 90,3%; che phần giữa (che watermark) đạt 85,6% → model dựa vào chính vùng da, không dựa vào watermark hay nền.

![Kiểm tra đường tắt](../ai-service/reports/bao_cao_cu/14_v2_shortcut_check.png)

#### 5.4. Cắt vùng da theo điểm mốc khuôn mặt
Bản đầu dùng bộ phát hiện mặt Haar với tỉ lệ cố định nên hay cắt lệch (vùng "trán" rơi vào tóc, kính). Bản mới dùng **YuNet** lấy 5 điểm mốc (2 mắt, mũi, 2 khóe miệng), đặt vùng theo trục khuôn mặt và bỏ vùng có dưới 55% điểm ảnh màu da.

| Cách đưa ảnh vào model (47 ô kiểm tra, 22 ô có tình trạng thật) | Đúng | Phát hiện đúng | Báo nhầm |
|---|---|---|---|
| Cả khuôn mặt | 26/47 | 1/22 | 0 |
| Nguyên ảnh | 25/47 | 0/22 | 0 |
| Cắt vùng (YuNet) | 29/47 | 10/22 | 6 |
| Cả mặt + các vùng | 30/47 | 11/22 | 6 |

![Cắt vùng da theo điểm mốc](../ai-service/reports/bao_cao_cu/16_v2_region_cropping.png)

#### 5.5. Các thí nghiệm không đưa lên web
| Lần train | Thay đổi | Test cũ (acc / F1) | Lý do không dùng |
|---|---|---|---|
| v2 (24/10) | Thay ảnh da thường cả mặt bằng vùng selfie cắt ra | 90,7% / 0,893 | Học thành "ảnh selfie = da bình thường", bỏ sót gần hết trên selfie (3/15 ô Nexdata) |
| v3 (04/11) | + vùng da cắt từ ACNE04 (chia theo người), 2.664 ảnh train | 89,7% / 0,893 | F1 test cũ giảm quá 1 điểm; trên selfie chỉ còn xác suất mụn 0,17–0,54 |
| v4 (04/11) | Giảm tỉ trọng ACNE04, thêm `--phone-aug`, 2.021 ảnh train | 90,9% / 0,901 | Không nhận ra mụn trên 3/3 selfie có mụn |

Trên tập holdout ACNE04 (164 ảnh, 68 người chưa dùng để train), v3/v4 tốt hơn rõ: phát hiện mụn ở 85,4% / 81,1% ảnh (v1: 71,3%), báo nhầm trên ảnh da thường 15% / 13% (v1: 75%). Nhưng điều kiện quan trọng nhất — nhận mụn trên selfie thật — không đạt, nên không thay model trên web. Bài học: thêm nhiều ảnh chụp phòng khám làm model "quen" kiểu ảnh đó và kém đi trên selfie.

Ngoài ra, model v1 được chấm trên 1.457 ảnh ACNE04 (dữ liệu ngoài): tỉ lệ ảnh có vùng xác suất mụn ≥ 0,5 tăng theo mức độ mụn: mức 0 (nhẹ) 55,9% · mức 1 79,3% · mức 2 90,3% · mức 3 86,9%; 508 ảnh không tìm thấy mặt/vùng da.

#### 5.6. Phiên bản vn1 (07/11/2026) — đang dùng
Fine-tune từ v1 trên **đủ 1.483 ảnh vùng da cũ + 139 ảnh người Việt** (nhãn trong `Nhan_tinh_trang_da.xlsx`; bỏ 2 ảnh trùng người với ảnh khác). Đánh giá trên ảnh người Việt bằng kiểm tra chéo 5 phần theo người (mỗi ảnh được chấm bởi model chưa thấy ảnh đó):

| Tình trạng | AUC v1 | AUC vn1 |
|---|---|---|
| Mụn | 0,756 | **0,821** |
| Đốm nâu | 0,523 | **0,651** |
| Nếp nhăn | 0,567 | **0,759** |
| Đỏ da | 0,558 | 0,538 |

*AUC là xác suất model chấm ảnh có tình trạng cao hơn ảnh không có; 0,5 là đoán bừa, 1 là hoàn hảo.*

- Mụn: số ảnh không có mụn bị báo nhầm giảm từ **78 xuống 5 trên 120 ảnh**.
- Tập test cũ (319 ảnh lâm sàng): **90,6%** (v1: 91,2%), gần như không quên kiến thức cũ.
- Đỏ da không cải thiện → backend hiệu chỉnh ngưỡng: chỉ báo đỏ da khi xác suất ≥ 0,7 (`redness_display_threshold`). Khi khách có trả lời câu hỏi nhạy cảm, chỉ số nhạy cảm = 50% ảnh + 50% câu trả lời.

Model cũ được sao lưu ở `ai-service/models/_backup_truoc_cond_vn1/` để quay lại khi cần.

---

### 6. SO SÁNH KIẾN TRÚC: CONVNEXT-TINY VÀ EFFICIENTNET-B0

#### 6.1. Mục đích và cách làm
Để kiểm tra lựa chọn ConvNeXt-Tiny có hợp lý không, đề tài train thêm **EfficientNet-B0** (Google, 2019) — kiến trúc CNN nhẹ, thiết kế cân bằng giữa độ chính xác và tốc độ — rồi so sánh với ConvNeXt-Tiny (Meta, 2022).

Hai model được so sánh **công bằng**: cùng ảnh train / valid / test, cùng tăng cường dữ liệu, cùng optimizer AdamW, learning rate 1e-4, OneCycleLR, label smoothing 0,1, batch 24, cùng TTA khi chấm. Mốc ConvNeXt là các lần train trên đúng bộ dữ liệu này: **loại da v2** (`runs/v2_convnext`) và **tình trạng da v1** (`runs/cond_v1_convnext`). Không so với bản đang chạy trên web (v3, vn1) vì hai bản đó có thêm ảnh người Việt.

| | Loại da | Tình trạng da |
|---|---|---|
| Dữ liệu | `dataset_skintype_vit_final_crop` | `data/conditions_v1` |
| Train / valid / test | 1.600 / 200 / 195 ảnh | 1.483 / 319 / 318 ảnh |
| Số epoch | 12 | 8 |

Khác biệt duy nhất: ConvNeXt train bằng float16 (AMP), EfficientNet-B0 train bằng float32 (`--no-amp`) vì GPU GTX 1650 cho kết quả NaN với float16 (mục 3.2). Mỗi model train 1 lần (seed 42).

#### 6.2. Độ chính xác

**Loại da (4 lớp, 195 ảnh test)**

| Model | Test acc | Macro F1 | Val acc tốt nhất | Epoch tốt nhất | Train acc cuối |
|---|---|---|---|---|---|
| ConvNeXt-Tiny | 74,9% | 0,726 | **72,5%** | 2 | 98,5% |
| EfficientNet-B0 | **75,9%** | **0,754** | 70,5% | 8 | 94,1% |

| Lớp — recall (F1) | Hỗn hợp | Khô | Thường | Dầu |
|---|---|---|---|---|
| ConvNeXt-Tiny | **84%** (0,77) | **94%** (0,85) | 36% (0,52) | 84% (0,77) |
| EfficientNet-B0 | 74% (0,76) | 82% (0,84) | **55% (0,64)** | **92%** (0,77) |

**Tình trạng da (5 lớp, 318 ảnh test)**

| Model | Test acc | Macro F1 | Val acc tốt nhất | Epoch tốt nhất | Train acc cuối |
|---|---|---|---|---|---|
| ConvNeXt-Tiny | **91,2%** | **0,910** | **91,8%** | 4 | 99,7% |
| EfficientNet-B0 | 89,3% | 0,885 | 91,5% | 5 | 96,0% |

| Lớp — recall (F1) | Mụn | Đốm nâu | Bình thường | Đỏ da | Nếp nhăn |
|---|---|---|---|---|---|
| ConvNeXt-Tiny | 86% (0,85) | **89% (0,90)** | 98% (0,96) | 92% (0,94) | 90% (0,90) |
| EfficientNet-B0 | 84% (0,83) | 81% (0,82) | 97% (0,95) | 91% (0,94) | 90% (0,89) |

#### 6.3. Độ nặng và tốc độ
Đo bằng `compare_archs.py`: ảnh 224×224, batch 1, trung bình 30 lần chạy; CPU 4 luồng, GPU GTX 1650.

| Model | Số tham số | Dung lượng file | Thời gian 1 ảnh (CPU) | Thời gian 1 ảnh (GPU) |
|---|---|---|---|---|
| ConvNeXt-Tiny | 28,6 triệu | 111 MB | 74 ms | 13 ms |
| EfficientNet-B0 | **5,3 triệu** | **16 MB** | **26 ms** | **9 ms** |

EfficientNet-B0 nhẹ hơn 5,4 lần, file nhỏ hơn 7 lần và chạy trên CPU nhanh hơn khoảng 2,5–3 lần. Thời gian đo dao động vài ms giữa các lần chạy (một lần đo khác: CPU 69 / 29 ms); số trong bảng là lần đo ghi trong `reports/arch_compare.json`.

#### 6.4. Nhận xét và lựa chọn
- **Loại da: hai model ngang nhau.** EfficientNet-B0 hơn 1 điểm trên test (≈ 2 ảnh / 195) nhưng thua 2 điểm trên valid, nên chênh lệch nằm trong mức dao động ngẫu nhiên. Hai model có điểm mạnh khác nhau: ConvNeXt nhận khô, hỗn hợp tốt hơn; EfficientNet nhận da thường (lớp khó nhất) và da dầu tốt hơn.
- **Tình trạng da: ConvNeXt-Tiny tốt hơn** khoảng 2 điểm accuracy và 0,025 macro F1, rõ nhất ở đốm nâu (recall 89% so với 81%).
- **ConvNeXt học thuộc nhanh hơn:** train acc gần 99–100% và đạt valid tốt nhất từ epoch 2–4; EfficientNet-B0 ít học thuộc hơn (train acc 94–96%) nhưng không vì thế mà tổng thể chính xác hơn.
- **Lựa chọn: giữ ConvNeXt-Tiny trên web**, vì ưu tiên độ chính xác ở bài toán tình trạng da và ở loại da không thua. Về tốc độ, trên GPU hai model gần như bằng nhau (13 ms so với 9 ms); trên CPU ConvNeXt mất khoảng 70 ms/ảnh, vẫn đủ nhanh vì mỗi lần soi da chỉ xử lý 1–3 ảnh, mỗi ảnh vài vùng da. EfficientNet-B0 là lựa chọn tốt nếu sau này cần chạy trên máy không có GPU hoặc trên điện thoại.
- Hạn chế của phép so sánh: mỗi model chỉ train 1 lần với 1 seed; muốn kết luận chắc hơn cần lặp lại 3–5 seed và lấy trung bình ± độ lệch chuẩn.

---

### 7. CHỈ SỐ ĐO TRỰC TIẾP, ĐIỂM DA VÀ TUỔI DA

#### 7.1. Năm chỉ số đo trên ảnh (`skin_metrics.py`)
Đo bằng thị giác máy tính trên vùng da (mặt nạ màu YCrCb): **độ bóng** (điểm phản sáng), **độ đỏ** (kênh a* của Lab), **độ sần** (Laplacian), **độ không đều màu**, **mật độ đốm tối**. Mỗi chỉ số quy về phân vị 0–100 so với 4.019 ảnh tham chiếu (`models/metric_calibration.json`). Cùng một ảnh luôn cho cùng một điểm.

#### 7.2. Điểm tình trạng và chỉ số hiển thị (`assessFromMeasurements`)
- Điểm tình trạng (cao = tốt) từ xác suất model: `điểm = 100 − 85 × p` (p = 0 → 100, p = 1 → 15).
- Độ mịn = 100 − (50% độ sần + 50 × max(p mụn, p nếp nhăn)).
- Sắc tố = 70 × p đốm nâu + 30% trung bình (không đều màu, đốm tối).
- Độ ẩm suy ra từ phân phối loại da; độ dầu lấy từ mức dầu model v3.
- Gemini chỉ viết nhận xét và chu trình chăm sóc, được yêu cầu nhất quán với các điểm đo này; điểm số không do Gemini quyết định.

#### 7.3. Tuổi da (`estimateSkinAge`)
Tuổi da = tuổi nhìn từ ảnh (Gemini đoán trên vùng mặt đã cắt, temperature 0) + phần cộng do dấu hiệu lão hóa, không bao giờ trừ, tối đa +12 năm:
- Nếp nhăn: tối đa +2,25 năm; đốm nâu (từ 30 tuổi): tối đa +1 năm — chỉ tính phần xác suất vượt 25%.
- Bề mặt sần (thuộc 25% ảnh sần nhất): tối đa +1 năm.

Đo trên 139 ảnh người Việt có tuổi thật (07/11/2026):

| Cách tính | Sai số trung bình | Độ lệch |
|---|---|---|
| Gemini đoán tuổi nhìn từ ảnh | 5,1 năm | −1,4 |
| Hệ số cộng cũ (nếp nhăn 9, đốm 4 năm) | 5,6 năm | +2,1 (18–24 tuổi bị cộng +6,6) |
| Hệ số mới, giảm còn 1/4 (chọn bằng kiểm tra chéo 5 phần) | **5,0 năm** | −0,6 |

Gemini kéo tuổi về mức giữa: 18–24 tuổi bị đoán cao +4,0 năm; 40–49 tuổi bị đoán thấp −7,7; từ 50 tuổi thấp −10. Thử bù tuyến tính chỉ giảm sai số còn 4,95 năm nên chưa áp dụng. **Tuổi da là phần yếu nhất của hệ thống.**

**Cập nhật 23/11/2026: đổi model đoán tuổi và trừ 3 năm.** Khách trẻ phản ánh bị đoán già (23–24 tuổi được báo 28–29). Đo lại trên 141 ảnh người Việt có tuổi thật, đúng quy trình web (`ai-service/eval_age.py`, kết quả `reports/age_eval.json`):

| Cách tính tuổi nhìn từ ảnh | Sai số TB | Lệch TB | 18–24 | 25–34 | 35–49 | 50+ | Bị đoán già hơn tuổi thật |
|---|---|---|---|---|---|---|---|
| `gemini-flash-lite-latest` (bản cũ, lúc đo = 3.5-flash-lite) | 5,4 năm | −1,3 | +4,1 | −1,4 | −5,2 | −10,1 | 62/141 |
| `gemini-3.1-flash-lite` | 5,1 năm | −2,2 | +3,0 | −2,8 | −6,5 | −8,4 | 50/141 |
| **`gemini-3.1-flash-lite` − 3 năm, không dưới 18 (đang dùng)** | 6,3 năm | −5,2 | **+0,1** | −5,7 | −9,5 | −11,4 | **26/141** |

- Đã thử hiệu chỉnh theo trung bình (hồi quy đơn điệu), đảo ngược, khớp phân vị và tối ưu theo nhóm tuổi (`ai-service/calibrate_age.py`, kiểm tra chéo 5 phần). Không cách nào làm mọi nhóm tuổi lệch đều, vì Gemini đoán người 20 và 30 tuổi gần như cùng mức (26–28); hai cách đầu còn đẩy người được đoán 28 lên 29–31.
- Theo yêu cầu "tuổi hiển thị phải thấp, không đoán già khách", chọn trừ cố định 3 năm: người trẻ gần đúng tuổi, người lớn tuổi được hiển thị trẻ hơn. Nếu Gemini đoán dưới 18 thì giữ nguyên, không nâng lên.
- Đánh đổi: sai số trung bình tăng từ 5,1 lên 6,3 năm (do cố ý lệch thấp).

---

### 8. CHATBOT GỢI Ý SẢN PHẨM

Chatbot không train model riêng. Thay vào đó là kiến trúc **RAG (Retrieval-Augmented Generation)**: Gemini hiểu câu hỏi → truy vấn sản phẩm thật trong PostgreSQL → Gemini viết câu trả lời chỉ dựa trên các sản phẩm tìm được. Cách này giúp chatbot không bịa ra sản phẩm không có trong kho, và kho cập nhật thì chatbot cập nhật theo mà không cần train lại.

#### 8.1. Luồng xử lý `/api/chat` (`backend/src/index.ts`, `geminiService.ts`)
```
Tin nhắn khách + 6–8 lượt chat gần nhất
   │
   ├─ Có ảnh? → analyzeUploadedImage: nhận diện sản phẩm/làn da trong ảnh, trả từ khóa sản phẩm
   │
   ▼
1. analyzeUserIntent (Gemini, trả JSON)
   intent: product_recommendation | policy_shipping | policy_return
           | promotion_info | contact_info | chitchat
   skinType, concern, searchKeywords (≤ 3 từ khóa loại sản phẩm/thương hiệu), budgetMin, budgetMax
   │
   ▼
2. searchProductsForRAG (Prisma)  — chỉ khi intent = product_recommendation
   lọc: đang bán + còn hàng + khoảng giá
   khớp TẤT CẢ từ khóa trong tên / slug / mô tả ngắn / mô tả
   → không có kết quả thì nới thành khớp MỘT từ khóa
   ưu tiên sản phẩm nổi bật, lấy tối đa 6
   │
   ▼
3. generateChatResponse (Gemini, trả JSON)
   ngữ cảnh: lịch sử chat, ý định, chính sách cửa hàng,
             danh sách sản phẩm (ID, tên, giá, danh mục, mô tả)
   ràng buộc: CHỈ gợi ý sản phẩm trong danh sách;
              trả recommendedProductIds, 3–4 câu gợi ý tiếp theo
   │
   ▼
Frontend (chat-box.tsx): hiển thị câu trả lời markdown + thẻ sản phẩm + nút gợi ý
Trạng thái hội thoại giữ lại skinType, concern cho các lượt sau
```

#### 8.2. Cấu hình model và độ ổn định
| Thông số | Giá trị | Lý do |
|---|---|---|
| Model chính | `gemini-3.1-flash-lite` (biến `GEMINI_MODEL`) | đo 18/11/2026 (10 câu chat trả JSON): trung vị 1,3 giây, trả lời ngang hoặc nhỉnh hơn 2.5-flash-lite; 2/10 lần báo 503 quá tải |
| Model dự phòng (theo thứ tự) | `gemini-2.5-flash-lite` → `gemini-2.5-flash` → `gemini-2.0-flash-lite` | 2.5-flash-lite: 10/10 lần thành công, trung vị 1,2 giây, không lỗi |
| Không dùng | `gemini-flash-lite-latest` (bản cũ trước 18/11/2026) | tên tự cập nhật, lúc đo trỏ tới `gemini-3.5-flash-lite`: trung vị 8,6 giây, chậm nhất 27 giây, 2/10 lần 503. Ghim tên phiên bản cụ thể để Google không tự đổi model |
| Không dùng được (gói miễn phí) | Pro (`gemini-pro-latest`, `gemini-3.1-pro-preview`), Gemini 4 | bị chặn ngay (429 hết hạn mức), cần bật thanh toán |
| Giới hạn thời gian | 7,5 giây (văn bản), 22 giây (ảnh) | tránh để khách chờ lâu khi model quá tải |
| Chuyển model | model lỗi/quá hạn → chuyển ngay sang model kế tiếp; model lỗi bị tạm ngưng 15 giây (hết hạn mức ngày: 30 phút) | các câu sau đi thẳng sang dự phòng, không phải chờ model đang quá tải |
| Đầu ra | `responseMimeType: application/json` | parse được trực tiếp, không phải tách văn bản |

**Chatbot dự phòng theo luật.** Khi chưa cấu hình `GEMINI_API_KEY` hoặc Gemini lỗi, backend dùng chatbot theo luật: bỏ dấu, lọc từ dừng ("cho", "mua", "tư vấn"...), nhận diện từ khóa thương hiệu/loại sản phẩm (skin1004, cocoon, kem chống nắng, tẩy trang, cushion...) rồi truy vấn Prisma. Chatbot vì vậy luôn trả lời được, chỉ kém tự nhiên hơn.

#### 8.3. Gợi ý sản phẩm trong báo cáo soi da
Trong `analyzeSkinMultiAngle`, sản phẩm được tìm bằng cùng hàm `searchProductsForRAG`, thử lần lượt 3 bộ từ khóa cho tới khi có kết quả:
1. Từ khóa Gemini đề xuất từ ảnh và kết quả đo (ví dụ "serum", "kem chống nắng").
2. Từ khóa theo hồ sơ loại da (`SKIN_TYPE_PROFILE`).
3. Bộ mặc định: "serum", "chống nắng", "dưỡng ẩm".

#### 8.4. Đánh giá
Chưa có bộ câu hỏi chuẩn để đo định lượng chatbot. Những gì đã kiểm tra thủ công: thời gian trả lời (đo 18/11/2026: trung vị 1,3 giây/lần gọi với `gemini-3.1-flash-lite`, 1,2 giây với `gemini-2.5-flash-lite`), cơ chế chuyển model khi quá tải, và việc chatbot chỉ trả ID sản phẩm có trong danh sách truy vấn.

---

### 9. HẠN CHẾ VÀ HƯỚNG PHÁT TRIỂN

**Hạn chế**
1. **Khoảng cách ảnh lâm sàng – selfie.** Ảnh train tình trạng da phần lớn là ảnh lâm sàng chụp cận; trên selfie điện thoại, độ chính xác giảm rõ. Ảnh người Việt có nhãn mới có 139–141 ảnh.
2. **Loại da trên selfie chỉ 53,9%.** Loại da khó nhìn từ một ảnh (phụ thuộc ánh sáng, thời điểm chụp, trang điểm), nên vẫn cần bảng câu hỏi bổ trợ.
3. **Đỏ da trên ảnh người Việt gần như đoán bừa** (AUC 0,54), đang xử lý bằng ngưỡng 0,7 và câu hỏi nhạy cảm.
4. **Tuổi da sai trung bình 5 năm**, chủ yếu do Gemini đoán tuổi nhìn từ ảnh.
5. **Chatbot chưa có đánh giá định lượng.** Tìm sản phẩm dựa trên khớp từ khóa nên phụ thuộc cách đặt tên sản phẩm; loại da/vấn đề da chưa được dùng làm bộ lọc trực tiếp trong truy vấn.
6. **Kết quả soi da chưa tự chuyển sang chatbot**: trang báo cáo hiện có nút "Phân tích lại" và "Xem cửa hàng", chưa có nút mở chatbot kèm ngữ cảnh da.

**Hướng phát triển**
1. Thu thập thêm 200–300 selfie người Việt có nhãn theo vùng da, train lại theo cách đã làm ở vn1 (đủ dữ liệu cũ + dữ liệu mới, kiểm tra chéo theo người, kiểm tra trùng bằng hash hình).
2. Gắn thẻ loại da/vấn đề da cho sản phẩm trong cơ sở dữ liệu để truy vấn lọc theo thẻ thay vì chỉ khớp từ khóa; có thể thêm tìm kiếm ngữ nghĩa (embedding).
3. Xây bộ 50–100 câu hỏi mẫu có đáp án (sản phẩm phù hợp, chính sách) để đo độ chính xác ý định, tỉ lệ gợi ý đúng sản phẩm và thời gian trả lời của chatbot.
4. Truyền kết quả soi da (loại da, tình trạng, điểm) sang chatbot để tư vấn tiếp theo đúng làn da của khách.
5. Thay Gemini đoán tuổi bằng model tuổi train trên ảnh người Việt có tuổi thật.

---

### 10. PHỤ LỤC: CHẠY LẠI VÀ VỊ TRÍ FILE

**Vị trí file**
| Nội dung | Đường dẫn |
|---|---|
| Model đang dùng + thông tin train | `ai-service/models/skin_type.pt`, `skin_type_oil.pt`, `skin_type.json`, `conditions.pt`, `conditions.json` |
| Model cũ (sao lưu) | `ai-service/models/_backup_v1/`, `_backup_truoc_v3/`, `_backup_truoc_cond_vn1/` |
| Từng lần train (lịch sử epoch, dự đoán test) | `ai-service/runs/<tên lần train>/` |
| Kết quả đánh giá, hình | `ai-service/reports/*.json`, `*.png`; báo cáo chi tiết v1–v2: `ai-service/reports/index.html`, `Bao_cao_huan_luyen_model.pdf` |
| Service AI | `ai-service/server.py`, `faces.py`, `skin_metrics.py` |
| Kết hợp kết quả, chatbot | `backend/src/services/skinModelService.ts`, `skinQuiz.ts`, `geminiService.ts`; `backend/src/index.ts` (`/api/chat`, `/api/skin-analysis`) |
| So sánh ConvNeXt-Tiny / EfficientNet-B0 (mục 6) | `ai-service/compare_archs.py`, kết quả `ai-service/reports/arch_compare.json`; model `ai-service/runs/v2_effb0/`, `runs/cond_v1_effb0/` |

**Lệnh chạy lại (trong thư mục `ai-service/`)**
```bash
# Loại da phiên bản 2
.venv/Scripts/python train.py --format folder --data "<dataset_skintype_vit_final_crop>" --per-class 0 --arch convnext_tiny --epochs 12 --lr 1e-4 --batch 24 --out runs/v2_convnext

# Tình trạng da phiên bản 1: lọc dữ liệu rồi train
.venv/Scripts/python prepare_conditions.py
.venv/Scripts/python train.py --format folder --data data/conditions_v1 --classes acne,dark_spots,normal,redness,wrinkles --per-class 0 --arch convnext_tiny --epochs 8 --lr 1e-4 --batch 24 --out runs/cond_v1_convnext

# Thí nghiệm ACNE04 (GTX 1650: float32, batch 12)
.venv/Scripts/python prepare_conditions_v3.py
.venv/Scripts/python train.py --data data/conditions_v3 --format folder --classes acne,dark_spots,normal,redness,wrinkles --arch convnext_tiny --per-class 0 --epochs 8 --batch 12 --no-amp --out runs/cond_v3_convnext
.venv/Scripts/python eval_conditions_v3.py --new runs/cond_v3_convnext

# So sánh kiến trúc (mục 6): train EfficientNet-B0 trên cùng dữ liệu rồi lập bảng so sánh
.venv/Scripts/python train.py --format folder --data "<dataset_skintype_vit_final_crop>" --per-class 0 --arch efficientnet_b0 --epochs 12 --lr 1e-4 --batch 24 --no-amp --out runs/v2_effb0
.venv/Scripts/python train.py --format folder --data data/conditions_v1 --classes acne,dark_spots,normal,redness,wrinkles --per-class 0 --arch efficientnet_b0 --epochs 8 --lr 1e-4 --batch 24 --no-amp --out runs/cond_v1_effb0
.venv/Scripts/python compare_archs.py

# Kiểm tra số liệu, rò rỉ, đường tắt, selfie thật
.venv/Scripts/python data_summary.py
.venv/Scripts/python verify_leakage.py
.venv/Scripts/python shortcut_check.py --model-dir runs/cond_v1_convnext --data data/conditions_v1
.venv/Scripts/python compare_input_modes.py --models runs/cond_v1_convnext runs/cond_v2_convnext

# Tạo bảng hiệu chỉnh 5 chỉ số đo và chạy service
.venv/Scripts/python skin_metrics.py --calibrate
.venv/Scripts/python -m uvicorn server:app --port 8000
```

Script train phiên bản v3 (loại da) và vn1 (tình trạng da) với ảnh người Việt được chạy trong phiên làm việc riêng và không nằm trong thư mục `ai-service/`; thông tin của hai lần train này được ghi trong `models/skin_type.json` và `models/conditions.json`.

**Nguồn dữ liệu**: Roboflow Universe "Skin Type" (CC BY 4.0); `dataset_skintype_vit_final_crop`; `SKIN_PROJECT_CLEANED2` (nhiều ảnh nguồn DermNet); ACNE04 (chỉ dùng thí nghiệm và đánh giá ngoài); ảnh mẫu Nexdata (chỉ dùng để test); ảnh selfie người Việt do tác giả thu thập và gắn nhãn (không đưa ảnh người thật vào báo cáo, chỉ dùng số liệu tổng hợp).
