"""
Đo các chỉ số da trực tiếp từ ảnh (thị giác máy tính cổ điển, không phải model học máy).

Chỉ số thô (raw) được quy về thang 0-100 bằng phân vị so với toàn bộ ảnh trong dataset
(file models/metric_calibration.json, tạo bằng:  python skin_metrics.py --calibrate --data ...).

    shine     tỉ lệ điểm phản sáng (sáng + ít bão hòa) trên da   -> độ bóng dầu
    redness   độ đỏ trung bình (kênh a* của Lab) trên da          -> đỏ / nhạy cảm
    roughness năng lượng chi tiết nhỏ (Laplacian) trên da         -> độ sần (ngược với mịn)
    unevenness độ lệch sáng tối diện rộng trên da                -> không đều màu / sắc tố
    spots     tỉ lệ điểm tối cục bộ (mụn, thâm, đốm nâu)          -> khuyết điểm
"""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

CALIB_PATH = Path(__file__).parent / "models" / "metric_calibration.json"
METRICS = ["shine", "redness", "roughness", "unevenness", "spots"]
WORK_SIZE = 256


def skin_mask(rgb: np.ndarray) -> np.ndarray:
    """Mặt nạ da theo ngưỡng YCrCb, chỉ lấy vùng giữa khung (bỏ tóc, nền)."""
    ycrcb = cv2.cvtColor(rgb, cv2.COLOR_RGB2YCrCb)
    _, cr, cb = cv2.split(ycrcb)
    mask = ((cr >= 135) & (cr <= 180) & (cb >= 85) & (cb <= 135)).astype(np.uint8)
    h, w = mask.shape
    center = np.zeros_like(mask)
    center[int(h * 0.15):int(h * 0.9), int(w * 0.15):int(w * 0.85)] = 1
    mask &= center
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return mask.astype(bool)


def raw_metrics(face: Image.Image) -> dict | None:
    """Trả về chỉ số thô; None nếu vùng da quá nhỏ để đo."""
    rgb = np.asarray(face.convert("RGB").resize((WORK_SIZE, WORK_SIZE)))
    mask = skin_mask(rgb)
    if mask.sum() < WORK_SIZE * WORK_SIZE * 0.08:
        return None

    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    L, a = lab[..., 0], lab[..., 1]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    s, v = hsv[..., 1], hsv[..., 2]

    # Bóng dầu: điểm rất sáng so với da xung quanh và ít màu
    v_skin = v[mask]
    shine = float(((v > np.percentile(v_skin, 50) + 45) & (s < 60) & mask).sum() / mask.sum())

    redness = float(a[mask].mean() - 128)

    lap = cv2.Laplacian(cv2.GaussianBlur(L, (3, 3), 0), cv2.CV_32F)
    roughness = float(np.abs(lap)[mask].mean())

    low = cv2.GaussianBlur(L, (0, 0), 12)
    unevenness = float(low[mask].std())

    local = cv2.GaussianBlur(L, (0, 0), 6)
    spots = float(((local - L > 8) & mask).sum() / mask.sum())

    return {"shine": shine, "redness": redness, "roughness": roughness,
            "unevenness": unevenness, "spots": spots}


_calib = None


def load_calibration():
    global _calib
    if _calib is None and CALIB_PATH.exists():
        _calib = json.loads(CALIB_PATH.read_text(encoding="utf-8"))
    return _calib


def to_percentile(name: str, value: float) -> int:
    """Quy chỉ số thô về 0-100 = % ảnh trong dataset có giá trị thấp hơn."""
    calib = load_calibration()
    if not calib:
        return 50
    qs = calib["quantiles"][name]  # 101 mốc phân vị 0..100
    return int(round(np.interp(value, qs, np.arange(101))))


def measure(faces: list[Image.Image]) -> dict | None:
    """Đo nhiều ảnh (nhiều góc mặt) rồi lấy trung bình phân vị."""
    raws = [m for m in (raw_metrics(f) for f in faces) if m]
    if not raws:
        return None
    return {k: int(round(np.mean([to_percentile(k, r[k]) for r in raws]))) for k in METRICS} | {
        "measuredImages": len(raws)
    }


def calibrate(data: Path):
    """Tính phân vị của từng chỉ số trên toàn bộ dataset + trung bình theo loại da."""
    from faces import crop_face
    from train import CLASSES, read_split

    values = {k: [] for k in METRICS}
    by_class = {c: {k: [] for k in METRICS} for c in CLASSES}
    skipped = 0
    for split in ("train", "valid", "test"):
        for path, label in read_split(data / split):
            face, _ = crop_face(Image.open(path))
            m = raw_metrics(face)
            if not m:
                skipped += 1
                continue
            for k in METRICS:
                values[k].append(m[k])
                by_class[CLASSES[label]][k].append(m[k])

    quantiles = {k: np.percentile(values[k], np.arange(101)).tolist() for k in METRICS}
    _calib_local = {"quantiles": quantiles}
    global _calib
    _calib = _calib_local
    class_means = {
        c: {k: round(float(np.mean([to_percentile(k, x) for x in by_class[c][k]])), 1) for k in METRICS}
        for c in CLASSES
    }
    CALIB_PATH.parent.mkdir(parents=True, exist_ok=True)
    CALIB_PATH.write_text(json.dumps({"quantiles": quantiles, "class_means": class_means,
                                      "images": len(values["shine"]), "skipped": skipped}, indent=1),
                          encoding="utf-8")
    print(f"Đã đo {len(values['shine'])} ảnh (bỏ {skipped} ảnh không đủ vùng da)")
    print("Điểm phân vị trung bình theo loại da:")
    print(f"  {'':<12}" + "".join(f"{k:>11}" for k in METRICS))
    for c in CLASSES:
        print(f"  {c:<12}" + "".join(f"{class_means[c][k]:>11}" for k in METRICS))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--calibrate", action="store_true")
    ap.add_argument("--data", default=r"C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass")
    args = ap.parse_args()
    if args.calibrate:
        calibrate(Path(args.data))
