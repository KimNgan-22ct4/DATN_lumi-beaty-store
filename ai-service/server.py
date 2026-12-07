"""
Service suy luận da cho backend Express.

Chạy:
    .venv/Scripts/python -m uvicorn server:app --port 8000

POST /predict
    body: {"images": ["data:image/jpeg;base64,...", ...]}   (1-3 ảnh)
    trả về: {"skinType": "oily", "confidence": 0.71,
             "probabilities": {"combination": .., "dry": .., "normal": .., "oily": ..},
             "perImage": [...],
             "oilScore": 2.7,                      # mức dầu 0 khô ... 4 dầu (model v3; null nếu model không có)
             "faceDetected": [true, ...],
             "measured": {"shine": 0-100, "redness": .., "roughness": .., "unevenness": .., "spots": ..} | null,
             "conditions": {                       # model tình trạng da, chấm theo vùng (null nếu chưa có model)
                 "probabilities": {"acne": .., "dark_spots": .., "normal": .., "redness": .., "wrinkles": ..},
                 "where": {"acne": "cằm", ...},    # vùng có xác suất cao nhất của từng tình trạng
                 "regions": [{"image": 0, "region": "trán", "probs": {...}}, ...]}}
"""

import base64
import io
import json
import os
from pathlib import Path

import torch
from fastapi import FastAPI, Header, HTTPException
from PIL import Image
from pydantic import BaseModel
from torchvision import transforms

import train as T
from faces import crop_face, skin_regions
from skin_metrics import measure

# Mô hình .pt lớn (>100 MB) nên khi deploy được đặt ở ổ bền /data/models (biến MODEL_DIR)
MODEL_DIR = Path(os.environ.get("MODEL_DIR") or Path(__file__).parent / "models")
device = "cuda" if torch.cuda.is_available() else "cpu"


def load_model(name: str):
    meta = json.loads((MODEL_DIR / f"{name}.json").read_text(encoding="utf-8"))
    T.CLASSES[:] = meta["classes"]
    model = T.build_model(meta.get("arch", "mobilenet_v3_small"), pretrained=False)
    model.load_state_dict(torch.load(MODEL_DIR / f"{name}.pt", map_location="cpu"))
    model.to(device).eval()
    tf = transforms.Compose([
        transforms.Resize((meta["img_size"], meta["img_size"])),
        transforms.ToTensor(),
        transforms.Normalize(meta["mean"], meta["std"]),
    ])
    return meta, model, tf


meta, model, preprocess = load_model("skin_type")
CLASSES = meta["classes"]
FACE_CROP = meta.get("face_crop", False)
TTA = meta.get("tta", False)

oil_head = None
if meta.get("oil_head") and (MODEL_DIR / meta["oil_head"]).exists():
    oil_head = torch.nn.Linear(model.classifier[2].in_features, 1)
    oil_head.load_state_dict(torch.load(MODEL_DIR / meta["oil_head"], map_location="cpu"))
    oil_head.to(device).eval()

cond = load_model("conditions") if (MODEL_DIR / "conditions.pt").exists() else None

app = FastAPI(title="Lumi Skin AI")


class PredictRequest(BaseModel):
    images: list[str]


def decode_image(data: str) -> Image.Image:
    if "," in data and data.startswith("data:"):
        data = data.split(",", 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")


def face_data_url(face: Image.Image, max_side: int = 768) -> str:
    im = face.copy()
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def run(m, tf, imgs, tta=True):
    batch = torch.stack([tf(img) for img in imgs]).to(device)
    with torch.no_grad():
        probs = torch.softmax(m(batch).float(), dim=1)
        if tta:
            probs = (probs + torch.softmax(m(torch.flip(batch, dims=[3])).float(), dim=1)) / 2
    return probs.cpu()


def run_skin_type(imgs, tta=True):
    batch = torch.stack([preprocess(img) for img in imgs]).to(device)

    def once(x):
        f = model.classifier[:2](model.avgpool(model.features(x)))
        probs = torch.softmax(model.classifier[2](f).float(), dim=1)
        oil = oil_head(f).float().squeeze(1) * 4 if oil_head is not None else None
        return probs, oil

    with torch.no_grad():
        probs, oil = once(batch)
        if tta:
            p2, o2 = once(torch.flip(batch, dims=[3]))
            probs = (probs + p2) / 2
            oil = (oil + o2) / 2 if oil is not None else None
    return probs.cpu(), (oil.clamp(0, 4).cpu() if oil is not None else None)


def predict_conditions(images):
    """Chấm từng vùng trán / má / cằm, đặt theo điểm mốc khuôn mặt (YuNet) và đã loại vùng toàn tóc/kính/nền.
    Ảnh không tìm thấy mặt (ảnh cận da) -> chấm cả ảnh.
    Không chấm cả khuôn mặt: model v1 nhận ảnh cả mặt là 'normal' (đường tắt đã kiểm chứng)."""
    cmeta, cmodel, ctf = cond
    classes = cmeta["classes"]
    patches, labels = [], []
    for idx, img in enumerate(images):
        regs, _ = skin_regions(img)
        if not regs:
            regs = {"toàn ảnh": img}
        for name, im in regs.items():
            patches.append(im)
            labels.append((idx, name))
    probs = run(cmodel, ctf, patches)
    regions = [{"image": i, "region": n, "probs": {c: round(float(v), 4) for c, v in zip(classes, row)}}
               for (i, n), row in zip(labels, probs)]
    # Tình trạng có ở bất kỳ vùng nào -> lấy xác suất cao nhất trong các vùng
    best = {c: max(regions, key=lambda r: r["probs"][c]) for c in classes}
    return {
        "probabilities": {c: best[c]["probs"][c] for c in classes},
        "where": {c: best[c]["region"] for c in classes},
        "regions": regions,
        "model": {"arch": cmeta["arch"], "test_acc": cmeta.get("test_acc"), "version": cmeta.get("version"),
                  # Ngưỡng xác suất đỏ da để báo "phát hiện" (model vn1 báo nhầm nhiều ở 0.5) - backend quy đổi theo ngưỡng này
                  "redness_threshold": cmeta.get("redness_display_threshold", 0.5)},
    }


@app.get("/health")
def health():
    return {"ok": True, "classes": CLASSES, "arch": meta.get("arch"), "device": device,
            "val_acc": meta.get("val_acc"), "test_acc": meta.get("test_acc"),
            "version": meta.get("version"), "oil_head": oil_head is not None,
            "conditions": cond[0]["classes"] if cond else None,
            "conditions_test_acc": cond[0].get("test_acc") if cond else None}


# Khi deploy có URL công khai: chỉ nhận request mang khóa AI_API_KEY (backend gửi qua header x-api-key)
AI_API_KEY = os.environ.get("AI_API_KEY", "").strip()


@app.post("/predict")
def predict(req: PredictRequest, x_api_key: str | None = Header(default=None)):
    if AI_API_KEY and x_api_key != AI_API_KEY:
        raise HTTPException(403, "Forbidden")
    images = [img for img in req.images if img][:3]
    if not images:
        raise HTTPException(400, "Cần ít nhất 1 ảnh")
    try:
        decoded = [decode_image(img) for img in images]
    except Exception as e:
        raise HTTPException(400, f"Ảnh không hợp lệ: {e}")

    crops = [crop_face(img) for img in decoded]
    faces = [face for face, _ in crops]
    model_inputs = faces if (FACE_CROP or meta.get("split") == "folder") else decoded
    probs, oil = run_skin_type(model_inputs, tta=TTA)
    mean = probs.mean(0)
    best = int(mean.argmax())
    return {
        "skinType": CLASSES[best],
        "confidence": round(float(mean[best]), 4),
        "probabilities": {c: round(float(p), 4) for c, p in zip(CLASSES, mean)},
        "perImage": [
            {c: round(float(p), 4) for c, p in zip(CLASSES, row)} for row in probs
        ],
        "oilScore": round(float(oil.mean()), 2) if oil is not None else None,
        "faceDetected": [found for _, found in crops],
        "faceCrop": face_data_url(faces[0]) if crops[0][1] else None,
        "measured": measure(faces),
        "conditions": predict_conditions(decoded) if cond else None,
        "model": {"arch": meta["arch"], "test_acc": meta.get("test_acc"), "trained_at": meta.get("trained_at"),
                  "version": meta.get("version")},
    }


def _warm_up():
    """Chạy thử 1 lần lúc khởi động để nạp xong CUDA / YuNet, tránh lượt khách đầu tiên quá chậm
    (backend chỉ chờ có giới hạn, quá hạn thì báo cáo mất phần đo của model AI)."""
    import sys
    import time
    # Khi chạy qua "npm run dev" (concurrently), Windows có thể dùng bảng mã cp1252 cho stdout: in chữ tiếng Việt
    # sẽ lỗi UnicodeEncodeError và làm service dừng ngay lúc khởi động -> thay ký tự không in được thay vì báo lỗi.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except Exception:
            pass
    t0 = time.time()
    try:
        img = Image.new("RGB", (640, 640), (205, 160, 140))
        crops = [crop_face(img)]
        faces = [face for face, _ in crops]
        run_skin_type(faces, tta=TTA)
        measure(faces)
        if cond:
            predict_conditions([img])
        print(f"[SkinAI] Đã khởi động xong model ({time.time() - t0:.1f}s)", flush=True)
    except Exception as e:
        try:
            print(f"[SkinAI] Chạy thử lúc khởi động lỗi (bỏ qua): {e}", flush=True)
        except Exception:
            pass


_warm_up()
