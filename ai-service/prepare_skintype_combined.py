"""
Gộp bộ Roboflow "Skin Type" (4.093 ảnh) vào dữ liệu train của model loại da, có lọc chặt.

    .venv/Scripts/python prepare_skintype_combined.py

Kết quả: data/skintype_combined/{train,valid,test}/{combination,dry,normal,oily}
  - valid / test: GIỮ NGUYÊN của dataset_skintype_vit_final_crop (để so sánh công bằng với model hiện tại)
  - train: train của bộ chính + ảnh Roboflow đã lọc
Lọc ảnh Roboflow:
  1. chỉ giữ ảnh YuNet tìm thấy khuôn mặt (có điểm mốc) -> cắt vùng mặt giống bộ chính
  2. mỗi ảnh gốc Roboflow ("xxx_jpg.rf.<mã>" -> "xxx_jpg") chỉ giữ 1 bản (bỏ bản augment / -Copy)
  3. bỏ ảnh gần trùng nhau trong chính Roboflow; nhóm trùng có nhãn mâu thuẫn -> bỏ cả nhóm
  4. bỏ mọi ảnh trùng ảnh gốc / gần trùng / là bản lật ngang của ẢNH VALID hoặc TEST bộ chính (chống rò rỉ)
  5. bỏ ảnh trùng với ảnh train bộ chính (không thêm dữ liệu mới)
"""

import json
import re
import shutil
from collections import Counter, defaultdict
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image, ImageOps

from faces import crop_face, detect_face
from train import read_split

ROOT = Path(__file__).parent
MAIN = Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop")
ROBO = Path(r"C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass")
OUT = ROOT / "data" / "skintype_combined"
CLASSES = ["combination", "dry", "normal", "oily"]
IMG_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
HAMMING = 10


def src_name(name: str):
    m = re.match(r"(.+?_jpe?g|.+?_png)\.rf\.[0-9a-f]+", name)
    return re.sub(r"(-Copy(\s*\(\d+\))?)+", "", m.group(1)) if m else None


def ph(im):
    return imagehash.phash(im).hash.flatten().astype(np.int32)


def min_dist(bank, h):
    return int(np.abs(bank - h).sum(1).min()) if len(bank) else 99


def main():
    if OUT.exists():
        raise SystemExit(f"{OUT} đã tồn tại - xóa trước khi chạy lại")
    stats = Counter()

    # Bộ chính: chép nguyên, lấy hash + tên gốc để chống rò rỉ
    main_files = {s: sorted(p for p in (MAIN / s).rglob("*") if p.suffix.lower() in IMG_EXT) for s in ("train", "valid", "test")}
    eval_hash, train_hash, eval_src, train_src = [], [], set(), set()
    for s, fs in main_files.items():
        for p in fs:
            dst = OUT / s / p.parent.name / p.name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dst)
            im = Image.open(p).convert("RGB")
            hs = [ph(im), ph(ImageOps.mirror(im))]
            sn = src_name(p.name)
            if s == "train":
                train_hash += hs
                train_src.add(sn)
            else:
                eval_hash += hs
                eval_src.add(sn)
            stats[f"bộ chính {s}"] += 1
    eval_hash, train_hash = np.array(eval_hash), np.array(train_hash)
    eval_src.discard(None)
    train_src.discard(None)

    # Roboflow: gom theo ảnh gốc, chỉ giữ 1 bản / ảnh gốc
    rows = read_split(ROBO / "train") + read_split(ROBO / "valid") + read_split(ROBO / "test")
    stats["Roboflow: ảnh gốc (kể cả bản augment)"] = len(rows)
    by_src = {}
    for p, label in rows:
        key = src_name(p.name) or p.stem
        by_src.setdefault(key, []).append((p, label))
    stats["Roboflow: số ảnh gốc khác nhau"] = len(by_src)

    cands = []
    for key, items in by_src.items():
        if len({l for _, l in items}) > 1:
            stats["bỏ: ảnh gốc có nhãn mâu thuẫn"] += 1
            continue
        p, label = items[0]
        if key in eval_src:
            stats["bỏ: cùng ảnh gốc với valid/test bộ chính (rò rỉ)"] += 1
            continue
        im = Image.open(p).convert("RGB")
        det = detect_face(im)
        if det is None or det[1] is None:
            stats["bỏ: không tìm thấy khuôn mặt (YuNet)"] += 1
            continue
        face, _ = crop_face(im)
        h, hm = ph(face), ph(ImageOps.mirror(face))
        h_full = ph(im)
        if min(min_dist(eval_hash, h), min_dist(eval_hash, hm), min_dist(eval_hash, h_full)) <= HAMMING:
            stats["bỏ: gần trùng / lật ngang ảnh valid/test bộ chính (rò rỉ)"] += 1
            continue
        if key in train_src or min(min_dist(train_hash, h), min_dist(train_hash, h_full)) <= HAMMING:
            stats["bỏ: đã có trong train bộ chính"] += 1
            continue
        cands.append({"key": key, "label": label, "face": face, "h": h})

    # Gần trùng trong chính Roboflow
    kept, bank = [], []
    for c in cands:
        if bank and min_dist(np.array(bank), c["h"]) <= HAMMING:
            stats["bỏ: gần trùng trong chính Roboflow"] += 1
            continue
        bank.append(c["h"])
        kept.append(c)

    added = Counter()
    for k, c in enumerate(kept):
        cls = CLASSES[c["label"]]
        dst = OUT / "train" / cls / f"roboflow_{k:05d}.jpg"
        c["face"].save(dst, quality=92)
        added[cls] += 1
    stats["THÊM vào train: ảnh Roboflow đã lọc"] = len(kept)

    per = {s: Counter(p.parent.name for p in (OUT / s).rglob("*") if p.suffix.lower() in IMG_EXT) for s in ("train", "valid", "test")}
    summary = {"stats": dict(stats), "added_per_class": dict(added), "final": {s: dict(v) for s, v in per.items()}}
    (ROOT / "data" / "skintype_combined_summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    for k, v in stats.items():
        print(f"  {k:<58} {v}")
    print("  Thêm theo lớp:", dict(added))
    for s, v in per.items():
        print(f"  {s:<6} {sum(v.values()):5} ảnh  {dict(sorted(v.items()))}")


if __name__ == "__main__":
    main()
