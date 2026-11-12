"""
Kiểm tra lại các con số trong báo cáo bằng cách đếm trực tiếp từ dữ liệu và file kết quả.

    .venv/Scripts/python verify_numbers.py

1. Số ảnh train / valid / test thực tế trên đĩa của từng dataset đã dùng
2. Ảnh test có trùng / gần trùng ảnh train không (md5 + pHash, nhiều ngưỡng)
3. Tính lại độ chính xác từ test_predictions.json (dự đoán từng ảnh) và so với số trong skin_type.json
"""

import hashlib
import json
from collections import Counter
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image

ROOT = Path(__file__).parent
DATASETS = {
    "Loại da v2 (dataset_skintype_vit_final_crop)": (Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop"), "v2_convnext"),
    "Tình trạng da v1 (data/conditions_v1)": (ROOT / "data" / "conditions_v1", "cond_v1_convnext"),
    "Tình trạng da v2 (data/conditions_v2)": (ROOT / "data" / "conditions_v2", "cond_v2_convnext"),
}
IMG_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}


def files(d):
    return sorted(p for p in d.rglob("*") if p.is_file() and p.suffix.lower() in IMG_EXT)


def phash(p):
    return imagehash.phash(Image.open(p).convert("RGB")).hash.flatten().astype(np.int32)


for name, (root, run) in DATASETS.items():
    print(f"\n================ {name} ================")
    split_files = {s: files(root / s) for s in ("train", "valid", "test")}
    for s, fs in split_files.items():
        by_cls = Counter(p.parent.name for p in fs)
        print(f"  {s:<6} {len(fs):5} ảnh  " + "  ".join(f"{c}={n}" for c, n in sorted(by_cls.items())))
    print(f"  TỔNG  {sum(len(v) for v in split_files.values()):5} ảnh")

    # 2. Trùng giữa test và train
    tr_md5 = {hashlib.md5(p.read_bytes()).hexdigest() for p in split_files["train"]}
    tr_ph = np.array([phash(p) for p in split_files["train"]])
    exact, near = 0, {4: 0, 8: 0, 12: 0}
    examples = []
    for p in split_files["test"]:
        if hashlib.md5(p.read_bytes()).hexdigest() in tr_md5:
            exact += 1
        d = int(np.abs(tr_ph - phash(p)).sum(1).min())
        for t in near:
            near[t] += d <= t
        if d <= 8 and len(examples) < 5:
            examples.append((d, p.name))
    print(f"  Test trùng y hệt train (md5): {exact}")
    print("  Test gần trùng train (pHash, khoảng cách Hamming): "
          + ", ".join(f"<= {t}: {n}" for t, n in near.items()))
    for d, n in examples:
        print(f"      ví dụ: {n} (khoảng cách {d})")

    # 3. Độ chính xác tính lại từ dự đoán từng ảnh
    meta = json.loads((ROOT / "runs" / run / "skin_type.json").read_text(encoding="utf-8"))
    preds = json.loads((ROOT / "runs" / run / "test_predictions.json").read_text(encoding="utf-8"))
    ok = sum(p["true"] == p["pred"] for p in preds)
    print(f"  Model {run}: ghi trong skin_type.json train={meta.get('train_images')} test={meta.get('test_images')} "
          f"test_acc={meta['test_acc']:.4f}")
    print(f"  Tính lại từ test_predictions.json: {ok}/{len(preds)} = {ok / len(preds):.4f}")
