"""Chạy dịch vụ AI khi deploy.

Đủ file mô hình trong MODEL_DIR -> chạy server.py như bình thường.
Thiếu -> chạy model_upload.py để nhận file mô hình (tải lên từng phần vì giới hạn 100 MB mỗi request),
tải xong thì khởi động lại ứng dụng.
"""
import os
from pathlib import Path

from model_upload import MODEL_DIR, missing_models

port = os.environ.get("PORT", "8000")
target = "model_upload:app" if missing_models() else "server:app"
print(f"[start] MODEL_DIR={MODEL_DIR} -> {target}", flush=True)
os.execvp("uvicorn", ["uvicorn", target, "--host", "0.0.0.0", "--port", port])
