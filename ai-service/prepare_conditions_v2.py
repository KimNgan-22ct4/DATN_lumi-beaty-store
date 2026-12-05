import csv
import json
import random
import shutil
from collections import Counter
from pathlib import Path

from PIL import Image

from faces import skin_regions

ROOT = Path(__file__).parent / "data"
V1, V2 = ROOT / "conditions_v1", ROOT / "conditions_v2"
NORMAL_FACES = Path(r"C:/Users/LAPTOP MSI/Downloads/archive/dataset_skintype_vit_final_crop")
GHOST = ROOT / "extra" / "ghost_closeups"
REAL_TEST = ROOT / "real_test_vn"
MAX_NORMAL_FACES = 220
MIN_REGION_SIDE = 48
SEED = 7


def pick_split(rng):
    r = rng.random()
    return "test" if r < 0.15 else "valid" if r < 0.30 else "train"


def main():
    if V2.exists():
        raise SystemExit(f"{V2} đã tồn tại - xóa trước khi chạy lại")
    rng = random.Random(SEED)
    stats = Counter()
    manifest = []

    v1_rows = list(csv.DictReader(open(ROOT / "conditions_v1_manifest.csv", encoding="utf-8")))
    for r in v1_rows:
        if r["class"] == "normal" and r["source"] == "skintype_normal":
            stats["bỏ: ảnh da thường cả mặt (v1)"] += 1
            continue
        src = V1 / r["split"] / r["class"] / r["file"]
        dst = V2 / r["split"] / r["class"] / r["file"]
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        manifest.append({"split": r["split"], "class": r["class"], "file": r["file"], "source": r["source"],
                         "source_path": r["source_path"], "region": ""})
        stats[f"giữ từ v1: {r['class']}"] += 1

    faces = sorted(p for s in ("train", "valid", "test") for p in (NORMAL_FACES / s / "normal").iterdir())
    rng.shuffle(faces)
    used = 0
    for p in faces:
        if used >= MAX_NORMAL_FACES:
            break
        im = Image.open(p).convert("RGB")
        im.thumbnail((1280, 1280))
        regs, found = skin_regions(im)
        regs = {k: v for k, v in regs.items() if min(v.size) >= MIN_REGION_SIDE}
        if not found or len(regs) < 2:
            stats["bỏ: ảnh mặt không cắt được >= 2 vùng da"] += 1
            continue
        used += 1
        split = pick_split(rng)
        for name, reg in regs.items():
            fname = f"normalreg_{used:04d}_{['trán', 'má trái', 'má phải', 'cằm'].index(name)}.jpg"
            dst = V2 / split / "normal" / fname
            dst.parent.mkdir(parents=True, exist_ok=True)
            reg.save(dst, quality=92)
            manifest.append({"split": split, "class": "normal", "file": fname, "source": "skintype_normal_region",
                             "source_path": str(p), "region": name})
            stats["thêm: vùng da thường (từ ảnh mặt thật)"] += 1

    for p in sorted(GHOST.iterdir()):
        split = pick_split(rng)
        im = Image.open(p).convert("RGB")
        im.thumbnail((512, 512))
        dst = V2 / split / "normal" / f"ghost_{p.stem}.jpg"
        im.save(dst, quality=92)
        manifest.append({"split": split, "class": "normal", "file": dst.name, "source": "ghost_closeup",
                         "source_path": str(p), "region": ""})
        stats["thêm: ảnh cận da ghost"] += 1

    with open(ROOT / "conditions_v2_manifest.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(manifest[0]))
        w.writeheader()
        w.writerows(manifest)
    counts = Counter((m["split"], m["class"]) for m in manifest)
    classes = sorted({m["class"] for m in manifest})
    summary = {"stats": dict(stats), "per_class": {c: {s: counts[(s, c)] for s in ("train", "valid", "test")} for c in classes}}
    (ROOT / "conditions_v2_summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    for k, v in stats.items():
        print(f"  {k:<45} {v}")
    for c, d in summary["per_class"].items():
        print(f"  {c:<12} train={d['train']:4} valid={d['valid']:4} test={d['test']:4} tổng={sum(d.values())}")


if __name__ == "__main__":
    main()
