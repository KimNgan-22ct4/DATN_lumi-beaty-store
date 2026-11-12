"""
Tạo data/conditions_v3 = conditions_v1 + vùng da cắt từ ACNE04 (chia theo TỪNG NGƯỜI).

    .venv/Scripts/python prepare_conditions_v3.py

Nguyên tắc chống rò rỉ:
  - test của v3 giữ NGUYÊN test của conditions_v1 để so sánh công bằng với model cũ.
  - Người trong ACNE04 chia train/valid/holdout theo persons.json, một người chỉ nằm ở một phần.
  - Người có ảnh trùng test/valid của v1 -> bỏ cả người. Người có ảnh trùng train của v1 -> chỉ cho vào train.
  - Holdout KHÔNG đưa vào thư mục train/valid/test, chỉ dùng để đánh giá (eval_conditions_v3.py).
  - Ảnh holdout còn giống ảnh train/valid (SFace, CLIP, pHash) cũng bị loại, phòng nhóm người gom sót.

Mẫu thêm vào, cắt đúng như server chấm (trán/má/cằm theo YuNet, ảnh thu nhỏ còn 1280px):
  acne    vùng có nốt mụn; ảnh YuNet không thấy mặt -> ô vuông quanh cụm mụn dày nhất
          và một ít ảnh toàn mặt (server chấm toàn ảnh khi không thấy mặt)
  normal  vùng không có nốt nào theo cả hai bộ nhãn (mẫu khó: cùng người, cùng ánh sáng, không có mụn),
          để model không học nhầm "ảnh kiểu ACNE04 = mụn"
"""

import csv
import json
import random
import re
import shutil
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path

import imagehash
import numpy as np
from PIL import Image, ImageOps

from faces import skin_region_boxes

ROOT = Path(__file__).parent
A = ROOT / "data/external/acne04"
IMG_DIR = A / "Classification/Classification/JPEGImages"
XML_DIR = A / "Detection/Detection/VOC2007/Annotations"
V1 = ROOT / "data/conditions_v1"
OUT = ROOT / "data/conditions_v3"
SEED = 42
INFER_SIDE = 1280
SAVE_SIDE = 512
HAMMING_MAX = 10
SPLIT = {"train": 0.65, "valid": 0.10, "holdout": 0.25}
CAP = {"train": {"whole": 200, "normal": 300}, "valid": {"whole": 40, "normal": 60}}
CLASSES = ["acne", "dark_spots", "normal", "redness", "wrinkles"]
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp"}


def load_lesions():
    """Tâm các nốt mụn theo tỉ lệ 0-1 của ảnh: {tên ảnh: (nốt nhãn gốc, nốt nhãn v2 hoặc None)}."""
    v2 = json.load(open(A / "Acne04-v2_annotations.json", encoding="utf-8"))
    id_img = {im["id"]: im for im in v2["images"]}
    v2_pts = {im["file_name"]: [] for im in v2["images"]}
    for a in v2["annotations"]:
        im = id_img[a["image_id"]]
        v2_pts[im["file_name"]].append((a["coordinates"][0] / im["width"], a["coordinates"][1] / im["height"]))
    out = {}
    for xml in XML_DIR.glob("*.xml"):
        root = ET.parse(xml).getroot()
        w, h = float(root.findtext("size/width")), float(root.findtext("size/height"))
        pts = []
        for b in root.iter("bndbox"):
            pts.append(((float(b.findtext("xmin")) + float(b.findtext("xmax"))) / 2 / w,
                        (float(b.findtext("ymin")) + float(b.findtext("ymax"))) / 2 / h))
        name = xml.stem + ".jpg"
        out[name] = (pts, v2_pts.get(name))
    return out


def phash_pair(im):
    return (imagehash.phash(im).hash.flatten().astype(np.int8),
            imagehash.phash(ImageOps.mirror(im)).hash.flatten().astype(np.int8))


def v1_overlap(files):
    """Ảnh ACNE04 gần trùng ảnh nào của conditions_v1 -> {tên: 'train'|'valid'|'test'}."""
    hs, owner = [], []
    for split in ("train", "valid", "test"):
        for p in (V1 / split).rglob("*"):
            if p.suffix.lower() in IMG_EXT:
                a, b = phash_pair(Image.open(p).convert("RGB"))
                hs += [a, b]
                owner += [split, split]
    H, owner = np.array(hs), np.array(owner)
    hits = {}
    for p in files:
        a = imagehash.phash(Image.open(p).convert("RGB")).hash.flatten().astype(np.int8)
        d = np.abs(H - a).sum(1)
        close = owner[d <= HAMMING_MAX]
        if len(close):
            hits[p.name] = "test" if "test" in close else "valid" if "valid" in close else "train"
    return hits


def split_persons(persons, hits):
    """Chia người theo mức mụn nặng nhất để các phần có tỉ lệ mức tương tự."""
    members = defaultdict(list)
    for name, pid in persons.items():
        members[pid].append(name)
    forced, dropped = {}, set()
    for pid, names in members.items():
        sources = {hits[n] for n in names if n in hits}
        if sources & {"test", "valid"}:
            dropped.add(pid)
        elif "train" in sources:
            forced[pid] = "train"
    rng = random.Random(SEED)
    level = lambda pid: max(int(re.match(r"levle(\d)", n).group(1)) for n in members[pid])
    assign = dict(forced)
    for lv in range(4):
        keys = sorted(p for p in members if level(p) == lv and p not in dropped and p not in forced)
        rng.shuffle(keys)
        n_hold, n_val = round(len(keys) * SPLIT["holdout"]), round(len(keys) * SPLIT["valid"])
        for i, p in enumerate(keys):
            assign[p] = "holdout" if i < n_hold else "valid" if i < n_hold + n_val else "train"
    return members, assign, dropped


def similar_to(holdout_names, other_names, sface_thr=0.65, clip_thr=0.95, phash_thr=8):
    """Tên ảnh holdout có ít nhất 1 ảnh train/valid giống.
    Ngưỡng chọn bằng cách xem các cặp ảnh theo từng mức: SFace với mặt nghiêng kém tin cậy (0.60-0.70 vẫn
    có cặp nam/nữ), CLIP từ 0.95 trở lên hay là cùng người hoặc cùng buổi chụp."""
    z = np.load(A / "person_features.npz")
    order = {p.name: i for i, p in enumerate(sorted(IMG_DIR.glob("*.jpg")))}
    sf = z["sface"] / np.maximum(np.linalg.norm(z["sface"], axis=1, keepdims=True), 1e-6)
    has, clip, ph = z["has_face"], z["clip"], z["ph"]
    h_idx = np.array([order[n] for n in holdout_names])
    o_idx = np.array([order[n] for n in other_names])
    S = (sf[h_idx] @ sf[o_idx].T) * np.outer(has[h_idx], has[o_idx])
    C = clip[h_idx] @ clip[o_idx].T
    close = np.zeros(len(h_idx), dtype=bool)
    for i in range(len(h_idx)):
        close[i] = (S[i] >= sface_thr).any() or (C[i] >= clip_thr).any() \
            or (np.abs(ph[o_idx] - ph[h_idx[i]]).sum(1) <= phash_thr).any()
    return {n for n, c in zip(holdout_names, close) if c}


def points_in(box, pts, size):
    x0, y0, x1, y1 = box
    return sum(x0 <= px * size[0] < x1 and y0 <= py * size[1] < y1 for px, py in pts)


def densest_crop(pts, size, frac=0.28):
    """Ô vuông cạnh frac*cạnh ngắn, đặt tại nốt có nhiều nốt khác quanh nó nhất."""
    side = int(min(size) * frac)
    best = max(pts, key=lambda p: sum(abs((p[0] - q[0]) * size[0]) < side / 2 and abs((p[1] - q[1]) * size[1]) < side / 2 for q in pts))
    cx, cy = best[0] * size[0], best[1] * size[1]
    x0 = int(min(max(0, cx - side / 2), size[0] - side))
    y0 = int(min(max(0, cy - side / 2), size[1] - side))
    return (x0, y0, x0 + side, y0 + side)


def save(im, split, cls, name, manifest, person, kind, src):
    d = OUT / split / cls
    d.mkdir(parents=True, exist_ok=True)
    im = im.copy()
    im.thumbnail((SAVE_SIDE, SAVE_SIDE))
    im.save(d / name, quality=92)
    manifest.append({"split": split, "class": cls, "file": name, "person": person, "kind": kind, "source": src})


def main():
    rng = random.Random(SEED)
    if OUT.exists():
        shutil.rmtree(OUT)
    # Chép nguyên conditions_v1 (test giữ y nguyên để so sánh)
    for split in ("train", "valid", "test"):
        for cls in CLASSES:
            (OUT / split / cls).mkdir(parents=True, exist_ok=True)
            for p in (V1 / split / cls).iterdir():
                shutil.copy2(p, OUT / split / cls / p.name)

    persons = json.load(open(A / "persons.json", encoding="utf-8"))
    files = sorted(IMG_DIR.glob("*.jpg"))
    hits = v1_overlap(files)
    members, assign, dropped = split_persons(persons, hits)
    lesions = load_lesions()
    stats = Counter()
    stats["ảnh ACNE04"] = len(files)
    stats["số người (nhóm)"] = len(members)
    stats["ảnh trùng conditions_v1"] = len(hits)
    stats["người bị bỏ do trùng test/valid v1"] = len(dropped)

    # Gần trùng trong cùng người: giữ 1 ảnh
    candidates = {"train": defaultdict(list), "valid": defaultdict(list)}
    manifest, holdout = [], []
    seen = defaultdict(list)
    for p in files:
        pid = persons[p.name]
        split = assign.get(pid)
        if split is None or p.name in hits:
            stats["bỏ: người hoặc ảnh trùng v1"] += 1
            continue
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        im.thumbnail((INFER_SIDE, INFER_SIDE))
        ph = imagehash.phash(im).hash.flatten().astype(np.int8)
        if any(np.abs(ph - q).sum() <= 6 for q in seen[pid]):
            stats["bỏ: gần trùng trong cùng người"] += 1
            continue
        seen[pid].append(ph)

        original, v2 = lesions[p.name]
        all_pts = original + (v2 or [])
        if split == "holdout":
            holdout.append({"file": p.name, "person": pid, "level": int(p.name[5])})
            continue

        boxes, found = skin_region_boxes(im)
        stats["thấy mặt" if found else "không thấy mặt"] += 1
        acne_regions, clean_regions = [], []
        for region, box in boxes.items():
            n_all, n_orig = points_in(box, all_pts, im.size), points_in(box, original, im.size)
            if n_orig >= 1 or n_all >= 2:
                acne_regions.append((n_all, region, box))
            elif v2 is not None and n_all == 0:
                clean_regions.append((region, box))
        stem = p.stem
        if acne_regions:
            n_all, region, box = max(acne_regions)
            save(im.crop(box), split, "acne", f"a04_{stem}_{region.replace(' ', '')}.jpg".encode("ascii", "ignore").decode(),
                 manifest, pid, "region", p.name)
            stats[f"{split}: acne vùng"] += 1
        elif not found and all_pts:
            save(im.crop(densest_crop(all_pts, im.size)), split, "acne", f"a04_{stem}_cum.jpg", manifest, pid, "cluster", p.name)
            stats[f"{split}: acne cụm"] += 1
        if clean_regions:
            candidates[split]["normal"].append((p, rng.choice(clean_regions), pid))
        if len(all_pts) >= 5:
            candidates[split]["whole"].append((p, None, pid))

    # Holdout phải sạch so với mọi ảnh ACNE04 ở train/valid (kể cả ảnh không được chọn làm mẫu)
    used = [n for n, pid in persons.items() if assign.get(pid) in ("train", "valid")]
    suspicious = similar_to([r["file"] for r in holdout], used)
    stats["holdout trước khi lọc"] = len(holdout)
    stats["holdout bỏ do còn giống train/valid"] = len(suspicious)
    holdout = [r for r in holdout if r["file"] not in suspicious]

    for split in candidates:
        for key in ("normal", "whole"):
            items = candidates[split][key]
            rng.shuffle(items)
            for p, reg, pid in items[:CAP[split][key]]:
                im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
                im.thumbnail((INFER_SIDE, INFER_SIDE))
                if key == "normal":
                    save(im.crop(reg[1]), split, "normal", f"a04_{p.stem}_sach.jpg", manifest, pid, "clean_region", p.name)
                else:
                    save(im, split, "acne", f"a04_{p.stem}_mat.jpg", manifest, pid, "whole", p.name)
                stats[f"{split}: {key}"] += 1

    with open(ROOT / "data/conditions_v3_manifest.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, ["split", "class", "file", "person", "kind", "source"])
        w.writeheader()
        w.writerows(manifest)
    json.dump(holdout, open(ROOT / "data/conditions_v3_holdout.json", "w", encoding="utf-8"), indent=0)

    # Kiểm tra lại: không người nào nằm ở nhiều phần
    where = defaultdict(set)
    for r in manifest:
        where[r["person"]].add(r["split"])
    for r in holdout:
        where[r["person"]].add("holdout")
    leaked = [p for p, s in where.items() if len(s) > 1]
    per_class = {s: {c: len(list((OUT / s / c).iterdir())) for c in CLASSES} for s in ("train", "valid", "test")}
    summary = {"stats": dict(stats), "holdout_images": len(holdout),
               "holdout_persons": len({r["person"] for r in holdout}),
               "persons_in_many_splits": len(leaked), "per_class": per_class}
    (ROOT / "data/conditions_v3_summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=1, ensure_ascii=False))
    if leaked:
        raise SystemExit(f"LỖI: {len(leaked)} người nằm ở nhiều phần")


if __name__ == "__main__":
    main()
