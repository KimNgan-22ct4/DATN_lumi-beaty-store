# Dịch vụ AI soi da: FastAPI + PyTorch chạy CPU
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=2 \
    PORT=8000

RUN apt-get update && apt-get install -y --no-install-recommends libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Chỉ chép code suy luận. Hai mô hình .pt (111 MB mỗi file) vượt giới hạn tải lên nên nằm ở ổ bền /data/models,
# được đưa lên qua model_upload.py; ở đây chỉ chép file nhỏ mà faces.py và skin_metrics.py cần.
COPY server.py train.py faces.py skin_metrics.py start.py model_upload.py ./
COPY models/face_detection_yunet_2023mar.onnx models/metric_calibration.json ./models/

ENV MODEL_DIR=/data/models
EXPOSE 8000
CMD ["python", "start.py"]
