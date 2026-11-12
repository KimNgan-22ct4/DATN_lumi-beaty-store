"""
Đánh giá lại một model đã train trên tập test (chia theo ảnh gốc), lưu dự đoán từng ảnh.

    .venv/Scripts/python evaluate.py --model-dir runs/convnext_face
"""

import argparse
import json
from pathlib import Path

import torch
from PIL import Image
from torch.utils.data import DataLoader
from torchvision import transforms

from train import (CLASSES, SkinDataset, ahash, build_model, evaluate, group_split, load_images, macro_f1,
                   predict_probs)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model-dir", required=True)
    ap.add_argument("--data", default=r"C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass")
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    model_dir = Path(args.model_dir)
    meta = json.loads((model_dir / "skin_type.json").read_text(encoding="utf-8"))
    device = "cuda" if torch.cuda.is_available() else "cpu"

    split = group_split(Path(args.data), args.seed)
    train_hashes = {ahash(Image.open(p)) for p, _ in split["train"]}
    test_rows = [r for r in split["test"] if ahash(Image.open(r[0])) not in train_hashes]
    items, _ = load_images(test_rows, meta.get("face_crop", False))

    tf = transforms.Compose([
        transforms.Resize((meta["img_size"], meta["img_size"])),
        transforms.ToTensor(),
        transforms.Normalize(meta["mean"], meta["std"]),
    ])
    dl = DataLoader(SkinDataset(items, tf), batch_size=32)

    model = build_model(meta["arch"], pretrained=False)
    model.load_state_dict(torch.load(model_dir / "skin_type.pt", map_location="cpu"))
    model.to(device)

    acc, confusion = evaluate(model, dl, device, tta=True)
    probs = predict_probs(model, dl, device)
    preds = [{"file": str(p), "true": CLASSES[l], "pred": CLASSES[max(range(len(CLASSES)), key=lambda i: pr[i])],
              "probs": {c: round(v, 4) for c, v in zip(CLASSES, pr)}}
             for (p, l), pr in zip(test_rows, probs)]
    (model_dir / "test_predictions.json").write_text(json.dumps(preds, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"{meta['arch']}: test_acc={acc:.2%} macro_f1={macro_f1(confusion):.3f} trên {len(preds)} ảnh")
    for name, row in zip(CLASSES, confusion):
        print(f"  {name:<12} {row}")


if __name__ == "__main__":
    main()
