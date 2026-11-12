"""
Kiểm tra model có học "đường tắt" (watermark, nền, kiểu chụp) thay vì học da không.

    .venv/Scripts/python shortcut_check.py --model-dir runs/cond_v1_convnext --data data/conditions_v1

So sánh độ chính xác trên tập test khi:
  - ảnh nguyên vẹn
  - CHE GIỮA ảnh (chỉ còn viền)  -> nếu vẫn cao: model dựa vào viền / watermark / bối cảnh
  - CHỈ GIỮ GIỮA ảnh (che viền)  -> nếu vẫn cao: model dựa vào chính vùng da
Kèm độ chính xác theo nguồn ảnh (manifest).
"""

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

import torch
from PIL import Image, ImageDraw
from torchvision import transforms

import train as T


def mask(img, mode, frac=0.6):
    img = img.copy()
    w, h = img.size
    x0, y0 = int(w * (1 - frac) / 2), int(h * (1 - frac) / 2)
    x1, y1 = w - x0, h - y0
    d = ImageDraw.Draw(img)
    gray = (124, 116, 104)
    if mode == "center":
        d.rectangle([x0, y0, x1, y1], fill=gray)
    elif mode == "border":
        d.rectangle([0, 0, w, y0], fill=gray)
        d.rectangle([0, y1, w, h], fill=gray)
        d.rectangle([0, 0, x0, h], fill=gray)
        d.rectangle([x1, 0, w, h], fill=gray)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model-dir", required=True)
    ap.add_argument("--data", required=True)
    args = ap.parse_args()
    d, data = Path(args.model_dir), Path(args.data)
    meta = json.loads((d / "skin_type.json").read_text(encoding="utf-8"))
    T.CLASSES[:] = meta["classes"]
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = T.build_model(meta["arch"], pretrained=False)
    model.load_state_dict(torch.load(d / "skin_type.pt", map_location="cpu"))
    model.to(device).eval()
    tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                             transforms.Normalize(meta["mean"], meta["std"])])

    source = {}
    manifest = data.parent / f"{data.name}_manifest.csv"
    if manifest.exists():
        for r in csv.DictReader(open(manifest, encoding="utf-8")):
            source[r["file"]] = r["source"]

    rows = T.read_folder(data / "test")
    results = {}
    for mode in ("none", "center", "border"):
        correct, by_src = 0, defaultdict(lambda: [0, 0])
        for i in range(0, len(rows), 32):
            batch = rows[i:i + 32]
            x = torch.stack([tf(mask(Image.open(p).convert("RGB"), mode)) for p, _ in batch]).to(device)
            with torch.no_grad():
                pred = T.predict_logits(model, x, tta=True).argmax(1).cpu().tolist()
            for (p, l), pr in zip(batch, pred):
                ok = int(pr == l)
                correct += ok
                key = (T.CLASSES[l], source.get(p.name, "?"))
                by_src[key][0] += ok
                by_src[key][1] += 1
        results[mode] = correct / len(rows)
        if mode == "none":
            print("Độ chính xác theo lớp / nguồn ảnh (ảnh nguyên vẹn):")
            for (c, s), (ok, n) in sorted(by_src.items()):
                print(f"  {c:<11} {s:<16} {ok}/{n} = {ok / n:.0%}")
    print(f"\nẢnh nguyên vẹn:              {results['none']:.1%}")
    print(f"Che giữa 60% (chỉ còn viền):  {results['center']:.1%}")
    print(f"Che viền (chỉ còn giữa 60%):  {results['border']:.1%}")
    print(f"Đoán bừa {len(T.CLASSES)} lớp:            {1 / len(T.CLASSES):.1%}")
    (d / "shortcut_check.json").write_text(json.dumps(results, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
