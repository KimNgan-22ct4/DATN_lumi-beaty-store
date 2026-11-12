"""
Lọc dataset SKIN_PROJECT_CLEANED2 thành bộ dữ liệu TÌNH TRẠNG DA MẶT sạch để train.

    .venv/Scripts/python prepare_conditions.py

Các bước (không sửa dữ liệu gốc; ảnh sạch được chép + thu nhỏ vào data/conditions_v1/):
  1. Bỏ lớp chàm (Eczema) - phần lớn ảnh tay, chân, không phải da mặt
  2. Bỏ ảnh augment sẵn (aug_*) và ảnh từ Roboflow "Skin Type" (nhãn kém, đã kiểm chứng 33-38%)
  3. Bỏ ảnh quá nhỏ (cạnh ngắn < 96px)
  4. Gom ảnh trùng / gần trùng bằng perceptual hash (pHash, Hamming <= 8):
       nhóm có nhãn mâu thuẫn -> bỏ cả nhóm; nhóm cùng nhãn -> giữ 1 ảnh độ phân giải cao nhất
  5. Lọc vùng cơ thể bằng CLIP: bỏ ảnh rõ ràng là tay / chân / lưng / không phải da
  6. Bổ sung ảnh da thường (mặt thật) từ dataset loại da để lớp "normal" không chỉ là ảnh quảng cáo
  7. Chia train/valid/test 70/15/15 theo từng lớp (mỗi nhóm trùng chỉ còn 1 ảnh nên không rò rỉ)
"""

import csv
import hashlib
import json
import random
from collections import Counter, defaultdict
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image

from body_filter import BodyPartFilter

SRC = Path(r"C:/Users/LAPTOP MSI/Downloads/archive (1)/SKIN_PROJECT_CLEANED2 copy")
NORMAL_EXTRA = Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop")
OUT = Path(__file__).parent / "data" / "conditions_v1"

CLASS_MAP = {
    "class0_normal": "normal",
    "class1_acne": "acne",
    "class2_wrinkles": "wrinkles",
    "class4_Rosacea": "redness",
    "class5_dark_spots": "dark_spots",
}
DROP_CLASSES = {"class3_Eczema"}
MIN_SIDE = 96
HAMMING_MAX = 8
NORMAL_EXTRA_MAX = 300
SAVE_MAX_SIDE = 512
SEED = 42


def collect():
    rows, stats = [], Counter()
    for p in sorted(SRC.rglob("*")):
        if not p.is_file():
            continue
        cls_dir = p.parent.name
        stats["ảnh gốc"] += 1
        if cls_dir in DROP_CLASSES:
            stats["bỏ: lớp chàm"] += 1
            continue
        if p.name.startswith("aug_"):
            stats["bỏ: ảnh augment sẵn"] += 1
            continue
        if ".rf." in p.name:
            stats["bỏ: ảnh Roboflow cũ"] += 1
            continue
        rows.append({"path": p, "cls": CLASS_MAP[cls_dir], "source": "skin_project"})
    return rows, stats


def collect_normal_extra():
    files = sorted(p for s in ("train", "valid", "test") for p in (NORMAL_EXTRA / s / "normal").iterdir())
    random.Random(SEED).shuffle(files)
    return [{"path": p, "cls": "normal", "source": "skintype_normal"} for p in files[:NORMAL_EXTRA_MAX]]


def load_meta(rows, stats):
    kept = []
    for r in rows:
        try:
            img = Image.open(r["path"])
            img.load()
        except Exception:
            stats["bỏ: ảnh lỗi"] += 1
            continue
        if min(img.size) < MIN_SIDE:
            stats["bỏ: ảnh quá nhỏ"] += 1
            continue
        r["size"] = img.size
        r["phash"] = imagehash.phash(img.convert("RGB"))
        r["md5"] = hashlib.md5(r["path"].read_bytes()).hexdigest()
        kept.append(r)
    return kept


def dedupe(rows, stats):
    """Union-find theo khoảng cách Hamming của pHash."""
    bits = np.array([r["phash"].hash.flatten() for r in rows], dtype=np.int32)
    dist = bits @ (1 - bits).T + (1 - bits) @ bits.T
    parent = list(range(len(rows)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    ii, jj = np.where(np.triu(dist <= HAMMING_MAX, k=1))
    for i, j in zip(ii.tolist(), jj.tolist()):
        parent[find(i)] = find(j)
    groups = defaultdict(list)
    for i, r in enumerate(rows):
        groups[find(i)].append(r)

    kept = []
    for g in groups.values():
        if len({r["cls"] for r in g}) > 1:
            stats["bỏ: nhóm trùng có nhãn mâu thuẫn"] += len(g)
            continue
        best = max(g, key=lambda r: r["size"][0] * r["size"][1])
        stats["bỏ: ảnh trùng / gần trùng"] += len(g) - 1
        kept.append(best)
    return kept


def body_filter(rows, stats):
    f = BodyPartFilter()
    kept, dropped = [], []
    for i in range(0, len(rows), 64):
        batch = rows[i:i + 64]
        ims = []
        for r in batch:
            im = Image.open(r["path"]).convert("RGB")
            im.thumbnail((448, 448))
            ims.append(im)
        for r, s in zip(batch, f.score(ims)):
            r["clip_face"], r["clip_best"] = s["face"], s["best"]
            # Bỏ ảnh rõ ràng là tay/chân/lưng hoặc không phải da; ảnh cận da không rõ vùng vẫn giữ
            if s["best"] != "face" and s["face"] < 0.3:
                stats[f"bỏ: CLIP nhận là {'cơ thể' if s['best'] == 'body' else 'không phải da'}"] += 1
                dropped.append(r)
            else:
                kept.append(r)
    return kept, dropped


def split(rows):
    rng = random.Random(SEED)
    by = defaultdict(list)
    for r in rows:
        by[r["cls"]].append(r)
    for cls, items in by.items():
        rng.shuffle(items)
        n = len(items)
        n_test, n_val = round(n * 0.15), round(n * 0.15)
        for k, r in enumerate(items):
            r["split"] = "test" if k < n_test else "valid" if k < n_test + n_val else "train"
    return rows


def save(rows):
    if OUT.exists():
        raise SystemExit(f"{OUT} đã tồn tại - xóa thư mục này trước khi chạy lại")
    OUT.mkdir(parents=True)
    with open(OUT.parent / "conditions_v1_manifest.csv", "w", newline="", encoding="utf-8") as fcsv:
        w = csv.writer(fcsv)
        w.writerow(["split", "class", "file", "source", "source_path", "width", "height", "phash", "md5", "clip_face", "clip_best"])
        for k, r in enumerate(rows):
            dst = OUT / r["split"] / r["cls"] / f"{r['cls']}_{k:05d}.jpg"
            dst.parent.mkdir(parents=True, exist_ok=True)
            im = Image.open(r["path"]).convert("RGB")
            im.thumbnail((SAVE_MAX_SIDE, SAVE_MAX_SIDE))
            im.save(dst, quality=92)
            w.writerow([r["split"], r["cls"], dst.name, r["source"], str(r["path"]), *r["size"], str(r["phash"]),
                        r["md5"], r["clip_face"], r["clip_best"]])


def main():
    rows, stats = collect()
    rows = load_meta(rows, stats)
    rows = dedupe(rows, stats)
    rows, dropped = body_filter(rows, stats)

    extra = load_meta(collect_normal_extra(), stats)
    # Ảnh bổ sung không được trùng ảnh đã có
    have = np.array([r["phash"].hash.flatten() for r in rows], dtype=np.int32)
    extra_ok = []
    for r in extra:
        b = r["phash"].hash.flatten().astype(np.int32)
        if (np.abs(have - b).sum(1) <= HAMMING_MAX).any():
            stats["bỏ: ảnh da thường bổ sung bị trùng"] += 1
        else:
            r["clip_face"], r["clip_best"] = 1.0, "face"
            extra_ok.append(r)
    stats["thêm: ảnh da thường (mặt thật)"] = len(extra_ok)
    rows += extra_ok

    rows = split(rows)
    save(rows)

    counts = Counter((r["split"], r["cls"]) for r in rows)
    summary = {"stats": dict(stats), "final_total": len(rows),
               "per_class": {c: {s: counts[(s, c)] for s in ("train", "valid", "test")}
                             for c in sorted({r["cls"] for r in rows})}}
    (OUT.parent / "conditions_v1_summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    (OUT.parent / "conditions_v1_dropped_clip.txt").write_text(
        "\n".join(f"{r['clip_best']}\t{r['clip_face']}\t{r['path']}" for r in dropped), encoding="utf-8")

    for k, v in stats.items():
        print(f"  {k:<40} {v}")
    print(f"\nCÒN LẠI: {len(rows)} ảnh")
    for c, d in summary["per_class"].items():
        print(f"  {c:<12} train={d['train']:4}  valid={d['valid']:4}  test={d['test']:4}  tổng={sum(d.values())}")


if __name__ == "__main__":
    main()
