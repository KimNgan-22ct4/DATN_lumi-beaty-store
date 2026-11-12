"""
Tạo data/conditions_v4 từ data/conditions_v3: giảm tỉ trọng mẫu ACNE04, giữ nguyên ảnh của conditions_v1.

    .venv/Scripts/python prepare_conditions_v4.py

Lý do: model v3 có quá nhiều mẫu ACNE04 chụp ở phòng khám nên bỏ sót mụn trên selfie.
Vẫn dùng đúng cách chia người của v3, nên test cũ và holdout không đổi và so sánh được trực tiếp.
"""

import csv
import json
import random
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).parent
V3 = ROOT / "data/conditions_v3"
OUT = ROOT / "data/conditions_v4"
SEED = 42
# Tỉ lệ giữ lại theo loại mẫu ACNE04
KEEP = {"region": 0.60, "cluster": 0.35, "whole": 0.25, "clean_region": 0.50}


def main():
    rng = random.Random(SEED)
    with open(ROOT / "data/conditions_v3_manifest.csv", newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    drop = set()
    kept = Counter()
    for split in ("train", "valid"):
        for kind, frac in KEEP.items():
            items = sorted((r for r in rows if r["split"] == split and r["kind"] == kind), key=lambda r: r["file"])
            rng.shuffle(items)
            n = round(len(items) * frac)
            kept[f"{split}: {kind}"] = n
            drop.update((r["split"], r["class"], r["file"]) for r in items[n:])

    if OUT.exists():
        shutil.rmtree(OUT)
    for path in V3.rglob("*"):
        if path.is_file():
            rel = path.relative_to(V3)
            if (rel.parts[0], rel.parts[1], path.name) in drop:
                continue
            (OUT / rel.parent).mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, OUT / rel)

    per_class = {s: {c.name: len(list(c.iterdir())) for c in sorted((OUT / s).iterdir())} for s in ("train", "valid", "test")}
    summary = {"kept_acne04": dict(kept), "dropped": len(drop), "per_class": per_class}
    (ROOT / "data/conditions_v4_summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
