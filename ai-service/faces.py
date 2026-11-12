"""
Phát hiện khuôn mặt và cắt vùng da (dùng chung cho train, test và server).

- YuNet (CNN của OpenCV, models/face_detection_yunet_2023mar.onnx): khung mặt + 5 điểm mốc
  (mắt trái, mắt phải, mũi, khóe miệng trái, khóe miệng phải). Dùng để đặt vùng trán / má / cằm
  theo đúng vị trí trên khuôn mặt, kể cả khi mặt hơi nghiêng.
- Haar cascade: dự phòng khi không có file YuNet hoặc YuNet không tìm thấy mặt.
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
_YUNET_PATH = Path(__file__).parent / "models" / "face_detection_yunet_2023mar.onnx"
_yunet = cv2.FaceDetectorYN.create(str(_YUNET_PATH), "", (320, 320), 0.7) if _YUNET_PATH.exists() else None

# Vùng da quá ít điểm ảnh màu da (tóc, kính, nền) thì bỏ, không đưa cho model chấm
MIN_SKIN_FRACTION = 0.55


def detect_face(img: Image.Image):
    """Trả về (box [x, y, w, h], landmarks 5x2 hoặc None) của khuôn mặt lớn nhất; None nếu không thấy."""
    rgb = np.asarray(img.convert("RGB"))
    h, w = rgb.shape[:2]
    if _yunet is not None:
        _yunet.setInputSize((w, h))
        _, faces = _yunet.detect(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
        if faces is not None and len(faces):
            f = max(faces, key=lambda r: r[2] * r[3])
            return f[:4], f[4:14].reshape(5, 2)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    min_side = max(24, int(min(h, w) * 0.12))
    faces = _cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(min_side, min_side))
    if len(faces):
        return max(faces, key=lambda f: f[2] * f[3]), None
    return None


def crop_face(img: Image.Image, margin: float = 0.3) -> tuple[Image.Image, bool]:
    """Trả về (ảnh vuông quanh khuôn mặt lớn nhất, có_tìm_thấy_mặt).
    Không thấy mặt -> trả ảnh gốc để model vẫn dự đoán được."""
    rgb = np.asarray(img.convert("RGB"))
    h, w = rgb.shape[:2]
    det = detect_face(img)
    if det is None:
        return img.convert("RGB"), False
    (x, y, fw, fh), _ = det
    cx, cy = x + fw / 2, y + fh / 2
    side = max(fw, fh) * (1 + 2 * margin)
    left, top = int(max(0, cx - side / 2)), int(max(0, cy - side / 2))
    right, bottom = int(min(w, cx + side / 2)), int(min(h, cy + side / 2))
    return Image.fromarray(rgb[top:bottom, left:right]), True


def skin_fraction(img: Image.Image) -> float:
    """Tỉ lệ điểm ảnh có màu da (ngưỡng YCrCb), dùng để loại vùng toàn tóc / kính / nền."""
    ycc = cv2.cvtColor(np.asarray(img.convert("RGB")), cv2.COLOR_RGB2YCrCb)
    cr, cb = ycc[..., 1], ycc[..., 2]
    return float(((cr >= 133) & (cr <= 180) & (cb >= 77) & (cb <= 135)).mean())


def skin_regions(img: Image.Image) -> tuple[dict[str, Image.Image], bool]:
    """Cắt vùng trán, má trái, má phải, cằm theo điểm mốc khuôn mặt.

    Trả về (các vùng đủ da, có_tìm_thấy_mặt). Không thấy mặt (ảnh cận da) -> {"toàn ảnh": img}.
    Vùng có tỉ lệ da < MIN_SKIN_FRACTION bị bỏ.
    """
    img = img.convert("RGB")
    boxes, found = skin_region_boxes(img)
    if not found:
        return {"toàn ảnh": img}, False
    return {name: img.crop(box) for name, box in boxes.items()}, True


def skin_region_boxes(img: Image.Image) -> tuple[dict[str, tuple[int, int, int, int]], bool]:
    """Khung (trái, trên, phải, dưới) của các vùng đủ da; ({}, False) nếu không thấy mặt."""
    img = img.convert("RGB")
    det = detect_face(img)
    if det is None:
        return {}, False
    (x, y, fw, fh), lm = det
    W, H = img.size

    if lm is not None:
        le, re, nose, ml, mr = lm  # "mắt trái" = mắt nằm bên trái ảnh
        d = float(np.linalg.norm(re - le))  # khoảng cách 2 mắt làm thước đo
        eye_c = (le + re) / 2
        u = (re - le) / max(d, 1e-6)          # trục ngang của khuôn mặt (theo đường nối 2 mắt)
        v = np.array([-u[1], u[0]])           # trục dọc, hướng xuống cằm
        m = max(float(np.dot((ml + mr) / 2 - eye_c, v)), 0.8 * d)  # khoảng mắt -> miệng theo trục dọc

        def at(a, b):  # điểm cách tâm 2 mắt a*d theo trục ngang, b theo trục dọc
            p = eye_c + a * d * u + b * v
            return float(p[0]), float(p[1])

        boxes = {
            # trán: trên đường mắt 0.85d (tránh lông mày; tóc mái bị loại nhờ ngưỡng tỉ lệ da)
            "trán": (*at(0, -0.85 * d), 0.90 * d, 0.32 * d),
            # má: ra ngoài 0.65d (tránh cánh mũi), ngang tầm giữa mắt và miệng
            "má trái": (*at(-0.65, 0.58 * m), 0.42 * d, 0.42 * d),
            "má phải": (*at(0.65, 0.58 * m), 0.42 * d, 0.42 * d),
            # cằm: dưới miệng 0.45d
            "cằm": (*at(0, m + 0.45 * d), 0.50 * d, 0.30 * d),
        }
    else:  # Haar không có điểm mốc -> ước lượng theo khung mặt
        boxes = {
            "trán": (x + 0.50 * fw, y + 0.15 * fh, 0.50 * fw, 0.18 * fh),
            "má trái": (x + 0.25 * fw, y + 0.62 * fh, 0.24 * fw, 0.24 * fh),
            "má phải": (x + 0.75 * fw, y + 0.62 * fh, 0.24 * fw, 0.24 * fh),
            "cằm": (x + 0.50 * fw, y + 0.95 * fh, 0.30 * fw, 0.15 * fh),
        }

    out = {}
    for name, (cx, cy, bw, bh) in boxes.items():
        box = (int(max(0, cx - bw / 2)), int(max(0, cy - bh / 2)), int(min(W, cx + bw / 2)), int(min(H, cy + bh / 2)))
        if box[2] - box[0] < 24 or box[3] - box[1] < 16:
            continue
        if skin_fraction(img.crop(box)) >= MIN_SKIN_FRACTION:
            out[name] = box
    return out, True


def face_regions(face: Image.Image) -> dict[str, Image.Image]:
    """[Cũ - giữ để tương thích] Chia ảnh vuông quanh mặt theo tỉ lệ cố định. Dùng skin_regions thay thế."""
    w, h = face.size

    def box(x0, y0, x1, y1):
        return face.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))

    return {
        "trán": box(0.30, 0.18, 0.70, 0.36),
        "má trái": box(0.22, 0.48, 0.42, 0.70),
        "má phải": box(0.58, 0.48, 0.78, 0.70),
        "cằm": box(0.38, 0.72, 0.62, 0.86),
    }
