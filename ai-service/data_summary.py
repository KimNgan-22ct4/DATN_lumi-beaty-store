"""
Tổng hợp dữ liệu train của các model: số ảnh, % trùng trong tập train, % rò rỉ train -> valid/test.

    .venv/Scripts/python data_summary.py      -> reports/data_summary.json

Trùng / rò rỉ đo bằng pHash (Hamming <= 10), có so cả bản lật ngang; ảnh Roboflow so thêm theo tên ảnh gốc.
"""

import json
import re
from collections import Counter
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).parent
IMG_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
TH = 10
SETS = {
    "skin_type": ("Loại da (đang dùng)", Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop")),
    "conditions": ("Tình trạng da v1 (đang dùng)", ROOT / "data" / "conditions_v1"),
    "skin_type_combined": ("Loại da gộp Roboflow (thí nghiệm)", ROOT / "data" / "skintype_combined"),
}


def src_name(name):
    m = re.match(r"(.+?_jpe?g|.+?_png)\.rf\.[0-9a-f]+", name)
    return m.group(1) if m else None


def hashes(p):
    im = Image.open(p).convert("RGB")
    return imagehash.phash(im).hash.flatten().astype(np.int32), imagehash.phash(ImageOps.mirror(im)).hash.flatten().astype(np.int32)


def main():
    out = {}
    for key, (label, root) in SETS.items():
        split = {s: sorted(p for p in (root / s).rglob("*") if p.suffix.lower() in IMG_EXT) for s in ("train", "valid", "test")}
        H = {s: [hashes(p) for p in fs] for s, fs in split.items()}

        # Trùng bên trong tập train: ảnh gần trùng (hoặc lật ngang) với một ảnh train khác đứng trước
        tr = split["train"]
        bank, dup_train = [], 0
        for h, hm in H["train"]:
            if bank:
                b = np.array(bank)
                if min(int(np.abs(b - h).sum(1).min()), int(np.abs(b - hm).sum(1).min())) <= TH:
                    dup_train += 1
            bank.append(h)

        # Rò rỉ: ảnh valid/test trùng ảnh gốc Roboflow / gần trùng / lật ngang với ảnh train
        tb = np.array([h for h, _ in H["train"]] + [m for _, m in H["train"]])
        tsrc = {src_name(p.name) for p in tr} - {None}
        leak = {}
        for s in ("valid", "test"):
            n = 0
            for p, (h, _) in zip(split[s], H[s]):
                sn = src_name(p.name)
                if (sn and sn in tsrc) or int(np.abs(tb - h).sum(1).min()) <= TH:
                    n += 1
            leak[s] = n
        counts = {s: len(v) for s, v in split.items()}
        per_class = {s: dict(Counter(p.parent.name for p in v)) for s, v in split.items()}
        out[key] = {"label": label, "counts": counts, "total": sum(counts.values()), "per_class": per_class,
                    "dup_in_train": dup_train, "dup_in_train_pct": round(dup_train / len(tr) * 100, 1),
                    "leak": leak, "leak_pct": {s: round(leak[s] / counts[s] * 100, 1) for s in leak}}
        print(f"{label}: {counts} | trùng trong train {dup_train} ({out[key]['dup_in_train_pct']}%) | "
              f"rò rỉ valid {leak['valid']} ({out[key]['leak_pct']['valid']}%), test {leak['test']} ({out[key]['leak_pct']['test']}%)")
    (ROOT / "reports" / "data_summary.json").write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
