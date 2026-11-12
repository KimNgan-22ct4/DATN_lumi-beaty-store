"""
So sánh model tình trạng da cũ và mới trên cùng các bài kiểm tra (không dùng dữ liệu train).

    .venv/Scripts/python eval_conditions_v3.py --new runs/cond_v3_convnext

Bài kiểm tra:
  A. test cũ conditions_v1 (318 ảnh): accuracy, macro-F1, recall từng lớp
  B. ACNE04 holdout (người chưa từng train): độ nhạy theo mức mụn, chấm như server
  C. Báo nhầm: vùng da không có nốt trong holdout + ảnh da thường trong test cũ
  D. 8 selfie người Việt (3 ảnh có mụn, 5 ảnh không), ngưỡng 50% như web

Model mới chỉ đạt khi thỏa cả (chốt trước khi train):
  1. Độ nhạy holdout cao hơn model cũ
  2. Macro-F1 test cũ không giảm quá 1 điểm %
  3. Tỉ lệ báo nhầm trên vùng sạch và ảnh da thường không tăng quá 2 điểm %
  4. Nhận ra ít nhất 2/3 selfie có mụn, và không báo nhầm trên selfie không mụn nhiều hơn model cũ
     (thêm từ vòng v4, chốt trước khi train; chỉ 8 ảnh nên chỉ là kiểm tra tối thiểu)
"""

import argparse
import json
import re
from collections import Counter
from pathlib import Path

import torch
from PIL import Image, ImageOps
from torchvision import transforms

import train as T
from faces import skin_region_boxes
from prepare_conditions_v3 import A, INFER_SIDE, load_lesions, points_in

ROOT = Path(__file__).parent
device = "cuda" if torch.cuda.is_available() else "cpu"
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp"}
ACNE_THR = 0.5


def load(folder, stem):
    meta = json.loads((Path(folder) / f"{stem}.json").read_text(encoding="utf-8"))
    T.CLASSES[:] = meta["classes"]
    model = T.build_model(meta["arch"], pretrained=False)
    model.load_state_dict(torch.load(Path(folder) / f"{stem}.pt", map_location="cpu"))
    model.to(device).eval()
    tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                             transforms.Normalize(meta["mean"], meta["std"])])
    return meta["classes"], model, tf


def probs_of(bundle, images):
    classes, model, tf = bundle
    out = []
    for i in range(0, len(images), 16):
        x = torch.stack([tf(im.convert("RGB")) for im in images[i:i + 16]]).to(device)
        with torch.no_grad():
            p = (torch.softmax(model(x).float(), 1) + torch.softmax(model(torch.flip(x, dims=[3])).float(), 1)) / 2
        out += [dict(zip(classes, row)) for row in p.cpu().tolist()]
    return out


def score_image(bundle, im):
    """Giống server.predict_conditions: chấm từng vùng; không có vùng -> chấm cả ảnh."""
    boxes, _ = skin_region_boxes(im)
    regions = [im.crop(b) for b in boxes.values()] or [im]
    rows = probs_of(bundle, regions)
    return {"acne": max(r["acne"] for r in rows),
            "any_top_acne": any(max(r, key=r.get) == "acne" for r in rows),
            "regions": len(boxes)}


def test_old(bundle):
    classes = bundle[0]
    root = ROOT / "data/conditions_v1/test"
    confusion = [[0] * len(classes) for _ in classes]
    for ci, c in enumerate(classes):
        files = [p for p in (root / c).iterdir() if p.suffix.lower() in IMG_EXT]
        for r in probs_of(bundle, [Image.open(p).convert("RGB") for p in files]):
            confusion[ci][classes.index(max(r, key=r.get))] += 1
    total = sum(map(sum, confusion))
    return {"images": total, "accuracy": round(100 * sum(confusion[i][i] for i in range(len(classes))) / total, 2),
            "macro_f1": round(100 * T.macro_f1(confusion), 2),
            "recall": {c: round(100 * confusion[i][i] / sum(confusion[i]), 1) for i, c in enumerate(classes)},
            "confusion": confusion}


def holdout(bundle):
    items = json.load(open(ROOT / "data/conditions_v3_holdout.json", encoding="utf-8"))
    lesions = load_lesions()
    by = {lv: Counter() for lv in range(4)}
    clean = Counter()
    for it in items:
        path = A / "Classification/Classification/JPEGImages" / it["file"]
        im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        im.thumbnail((INFER_SIDE, INFER_SIDE))
        s = score_image(bundle, im)
        b = by[it["level"]]
        b["n"] += 1
        b["any_top"] += s["any_top_acne"]
        b["p50"] += s["acne"] >= ACNE_THR

        # Vùng không có nốt nào theo cả hai bộ nhãn: model báo mụn là báo nhầm
        original, v2 = lesions[it["file"]]
        if v2 is None:
            continue
        boxes, _ = skin_region_boxes(im)
        crops = [im.crop(box) for box in boxes.values() if points_in(box, original + v2, im.size) == 0]
        if crops:
            for r in probs_of(bundle, crops):
                clean["n"] += 1
                clean["top_acne"] += max(r, key=r.get) == "acne"
                clean["p50"] += r["acne"] >= ACNE_THR
    n = sum(b["n"] for b in by.values())
    return {
        "images": n, "persons": len({i["person"] for i in items}),
        "per_level": {lv: {"n": b["n"], "any_top_pct": round(100 * b["any_top"] / max(b["n"], 1), 1),
                           "p50_pct": round(100 * b["p50"] / max(b["n"], 1), 1)} for lv, b in by.items()},
        "any_top_pct": round(100 * sum(b["any_top"] for b in by.values()) / n, 1),
        "p50_pct": round(100 * sum(b["p50"] for b in by.values()) / n, 1),
        "clean_regions": clean["n"],
        "clean_false_top_pct": round(100 * clean["top_acne"] / max(clean["n"], 1), 1),
        "clean_false_p50_pct": round(100 * clean["p50"] / max(clean["n"], 1), 1),
    }


def normal_faces(bundle):
    files = [p for p in (ROOT / "data/conditions_v1/test/normal").iterdir() if p.suffix.lower() in IMG_EXT]
    top = p50 = 0
    for p in files:
        s = score_image(bundle, Image.open(p).convert("RGB"))
        top += s["any_top_acne"]
        p50 += s["acne"] >= ACNE_THR
    return {"images": len(files), "false_top_pct": round(100 * top / len(files), 1),
            "false_p50_pct": round(100 * p50 / len(files), 1)}


def selfies(bundle):
    labels = json.load(open(ROOT / "data/real_test_vn/labels.json", encoding="utf-8"))
    probs = {}
    for p in sorted((ROOT / "data/real_test_vn").iterdir()):
        if p.suffix.lower() in IMG_EXT:
            im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
            im.thumbnail((INFER_SIDE, INFER_SIDE))
            probs[p.name] = round(score_image(bundle, im)["acne"], 3)
    acne = [n for n in probs if "acne" in labels[n]["conditions"]]
    clean = [n for n in probs if n not in acne]
    return {"probs": probs, "acne_total": len(acne), "acne_found": sum(probs[n] >= ACNE_THR for n in acne),
            "clean_total": len(clean), "clean_false": sum(probs[n] >= ACNE_THR for n in clean)}


def report(folder, stem):
    b = load(folder, stem)
    return {"test_cu": test_old(b), "holdout": holdout(b), "da_thuong": normal_faces(b), "selfie": selfies(b)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--new", required=True)
    ap.add_argument("--new-stem", default="skin_type")
    ap.add_argument("--out", default="reports/conditions_v3_compare.json")
    args = ap.parse_args()
    old, new = report(ROOT / "models", "conditions"), report(args.new, args.new_stem)
    checks = {
        "1_do_nhay_tang": new["holdout"]["any_top_pct"] > old["holdout"]["any_top_pct"],
        "2_f1_test_cu_khong_giam_qua_1": new["test_cu"]["macro_f1"] >= old["test_cu"]["macro_f1"] - 1,
        "3a_bao_nham_vung_sach": new["holdout"]["clean_false_top_pct"] <= old["holdout"]["clean_false_top_pct"] + 2,
        "3b_bao_nham_da_thuong": new["da_thuong"]["false_top_pct"] <= old["da_thuong"]["false_top_pct"] + 2,
        "4a_selfie_nhan_ra_mun": new["selfie"]["acne_found"] >= 2,
        "4b_selfie_khong_bao_nham_them": new["selfie"]["clean_false"] <= old["selfie"]["clean_false"],
    }
    result = {"cu": old, "moi": new, "dieu_kien": checks, "dat": all(checks.values())}
    (ROOT / args.out).write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(result, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
