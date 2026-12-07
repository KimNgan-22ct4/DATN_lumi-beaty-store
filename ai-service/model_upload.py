"""Nhận file mô hình qua HTTP, ghi vào MODEL_DIR (ổ bền /data/models khi deploy).

Mỗi request tối đa ~100 MB (giới hạn của Cloudflare) nên file được gửi thành nhiều phần:
    PUT  /model-upload/{tên}?offset=N   thân request = dữ liệu phần đó
    POST /model-upload/{tên}/done?sha256=...   kiểm tra mã băm rồi đổi tên thành file chính
Bắt buộc header x-api-key trùng biến AI_API_KEY.
"""
import hashlib
import os
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request

MODEL_DIR = Path(os.environ.get("MODEL_DIR") or Path(__file__).parent / "models")
REQUIRED = ["skin_type.json", "skin_type.pt", "skin_type_oil.pt", "conditions.json", "conditions.pt"]
AI_API_KEY = os.environ.get("AI_API_KEY", "").strip()


def missing_models():
    return [n for n in REQUIRED if not (MODEL_DIR / n).exists()]


app = FastAPI(title="Lumi Skin AI - nhận mô hình")


def _check(name: str, key: str | None):
    if not AI_API_KEY or key != AI_API_KEY:
        raise HTTPException(403, "Forbidden")
    if name not in REQUIRED:
        raise HTTPException(400, "Tên file không hợp lệ")


@app.get("/health")
def health():
    return {"ok": True, "setup": True, "missing": missing_models()}


@app.put("/model-upload/{name}")
async def upload_part(name: str, request: Request, offset: int = 0, x_api_key: str | None = Header(default=None)):
    _check(name, x_api_key)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    part = MODEL_DIR / f"{name}.part"
    data = await request.body()
    if offset == 0:
        part.write_bytes(b"")
    if part.stat().st_size != offset:
        raise HTTPException(409, f"offset sai, file tạm đang có {part.stat().st_size} byte")
    with part.open("ab") as f:
        f.write(data)
    return {"size": part.stat().st_size}


@app.post("/model-upload/{name}/done")
def finish(name: str, sha256: str, x_api_key: str | None = Header(default=None)):
    _check(name, x_api_key)
    part = MODEL_DIR / f"{name}.part"
    h = hashlib.sha256()
    with part.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    if h.hexdigest() != sha256:
        raise HTTPException(400, "Sai mã băm, tải lại file")
    part.replace(MODEL_DIR / name)
    return {"ok": True, "missing": missing_models()}
