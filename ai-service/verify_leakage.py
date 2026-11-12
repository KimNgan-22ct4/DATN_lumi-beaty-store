"""
Kiểm tra rò rỉ train -> test kỹ hơn và tính lại độ chính xác trên phần test SẠCH.

    .venv/Scripts/python verify_leakage.py

Một ảnh test bị coi là RÒ RỈ nếu:
  (a) cùng tên ảnh gốc Roboflow với một ảnh train ("xxx_jpg.rf.<mã>" -> "xxx_jpg"), hoặc
  (b) gần trùng ảnh train hoặc bản LẬT NGANG của ảnh train (pHash, Hamming <= 10)
Sau đó tính lại accuracy từ test_predictions.json chỉ trên ảnh test sạch.
"""

import json
import re
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).parent
IMG_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
THRESH = 10
CASES = [
    ("Loại da v2", Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop"), "v2_convnext"),
    ("Tình trạng da v1", ROOT / "data" / "conditions_v1", "cond_v1_convnext"),
    ("Tình trạng da v2", ROOT / "data" / "conditions_v2", "cond_v2_convnext"),
    ("Loại da gộp Roboflow", ROOT / "data" / "skintype_combined", "skintype_combined"),
]


def src_name(p: Path):
    m = re.match(r"(.+?_jpe?g|.+?_png)\.rf\.[0-9a-f]+", p.name)
    return re.sub(r"(-Copy(\s*\(\d+\))?)+", "", m.group(1)) if m else None


def hashes(p):
    im = Image.open(p).convert("RGB")
    return (imagehash.phash(im).hash.flatten().astype(np.int32),
            imagehash.phash(ImageOps.mirror(im)).hash.flatten().astype(np.int32))


for name, root, run in CASES:
    train = sorted(p for p in (root / "train").rglob("*") if p.suffix.lower() in IMG_EXT)
    test = sorted(p for p in (root / "test").rglob("*") if p.suffix.lower() in IMG_EXT)
    tr_src = {src_name(p) for p in train} - {None}
    th = [hashes(p) for p in train]
    tr = np.array([h for h, _ in th] + [m for _, m in th])  # ảnh train + bản lật ngang

    leaked = {}
    for p in test:
        s = src_name(p)
        if s and s in tr_src:
            leaked[p.name] = "cùng ảnh gốc Roboflow"
            continue
        h, _ = hashes(p)
        d = int(np.abs(tr - h).sum(1).min())
        if d <= THRESH:
            leaked[p.name] = f"gần trùng (pHash {d})"

    preds = json.loads((ROOT / "runs" / run / "test_predictions.json").read_text(encoding="utf-8"))
    clean = [x for x in preds if Path(x["file"]).name not in leaked]
    bad = [x for x in preds if Path(x["file"]).name in leaked]
    ok_all = sum(x["true"] == x["pred"] for x in preds)
    ok_clean = sum(x["true"] == x["pred"] for x in clean)
    ok_bad = sum(x["true"] == x["pred"] for x in bad)
    rf_test = sum(src_name(p) is not None for p in test)
    print(f"\n===== {name} ({run}) =====")
    print(f"  Ảnh test trên đĩa: {len(test)} (trong đó {rf_test} ảnh có tên kiểu Roboflow .rf.)")
    print(f"  Ảnh test bị rò rỉ: {len(leaked)}  -> "
          f"cùng ảnh gốc Roboflow: {sum(v.startswith('cùng') for v in leaked.values())}, "
          f"gần trùng/lật ngang: {sum(v.startswith('gần') for v in leaked.values())}")
    print(f"  Độ chính xác đã báo cáo: {ok_all}/{len(preds)} = {ok_all / len(preds):.1%}")
    print(f"  Độ chính xác trên test SẠCH: {ok_clean}/{len(clean)} = {ok_clean / max(len(clean), 1):.1%}")
    if bad:
        print(f"  (trên riêng ảnh rò rỉ: {ok_bad}/{len(bad)} = {ok_bad / len(bad):.1%})")
