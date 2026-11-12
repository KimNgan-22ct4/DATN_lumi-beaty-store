# Lumi Skin AI — model phân loại loại da

Model MobileNetV3-Small (transfer learning) phân loại 4 loại da: `combination`, `dry`, `normal`, `oily`.
Dataset: Roboflow "Skin Type.v1i.multiclass" (CC BY 4.0).

## Cài đặt (1 lần)
```bash
cd ai-service
python -m venv .venv
.venv/Scripts/pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/pip install fastapi uvicorn pillow numpy
```

Ngoài model, `skin_metrics.py` đo trực tiếp trên ảnh 5 chỉ số (bóng dầu, đỏ, sần, không đều màu, đốm tối),
quy về phân vị 0-100 so với ~4.000 ảnh của dataset. Backend dùng các chỉ số này để chấm điểm cố định.

## Train
```bash
# GPU: pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121
.venv/Scripts/python train.py --data "C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass" --per-class 0 --arch convnext_tiny --epochs 12 --lr 1e-4 --batch 24 --face-crop
.venv/Scripts/python skin_metrics.py --calibrate   # tạo models/metric_calibration.json
```
`opencv-python-headless` phải < 5 (bản 5 bỏ Haar cascade dùng để cắt mặt).

**Lưu ý chia dữ liệu:** chia train/valid/test gốc của Roboflow bị rò rỉ: ~86% ảnh test chỉ là bản xoay/đổi sáng
của ảnh train, nên độ chính xác trên đó (~89%) là ảo. `train.py` mặc định gộp lại và chia theo ảnh gốc
(`--roboflow-split` để dùng cách chia cũ khi cần so sánh).

## Kết quả (test trên ảnh gốc chưa từng thấy, 4 lớp, đoán bừa = 25%)
| Cách làm | Test acc |
|---|---|
| MobileNetV3, chia Roboflow (rò rỉ, không dùng) | 89.3% |
| MobileNetV3 | 33.3% |
| ConvNeXt-Tiny + cắt mặt (đang dùng) | 34.6% |
| ConvNeXt đặc trưng cố định + phân loại tuyến tính (+ cắt mặt) | 35.0% (38.2%) |
| Gemini 3.1 Flash-Lite (60 ảnh) | 38.3% |

Mọi cách đều dừng quanh 33-38% -> giới hạn nằm ở nhãn của dataset (ảnh web, nhiều ảnh quảng cáo/trang điểm),
không phải ở model.

## Chạy service (port 8000)
```bash
.venv/Scripts/python -m uvicorn server:app --port 8000
```
Backend Express gọi `POST /predict` qua biến `SKIN_AI_URL` (mặc định `http://localhost:8000`).
Nếu service không chạy, trang soi da vẫn hoạt động nhưng không có kết quả từ model.

## Kiểm tra nhanh
```bash
.venv/Scripts/python test_predict.py --data "C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass" --n 3
```
