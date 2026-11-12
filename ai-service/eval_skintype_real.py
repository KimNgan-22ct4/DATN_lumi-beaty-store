"""
So sánh các model LOẠI DA trên 8 ảnh selfie thật (data/real_test_vn, không dùng để train).

    .venv/Scripts/python eval_skintype_real.py --models runs/v2_convnext runs/skintype_combined

Cắt mặt bằng faces.crop_face (YuNet) giống server, có TTA lật ngang.
"""

import argparse
import json
from pathlib import Path

import torch
from PIL import Image
from torchvision import transforms

import train as TR
from faces import crop_face

T = Path(__file__).parent / "data" / "real_test_vn"
VI = {"combination": "hỗn hợp", "dry": "khô", "normal": "thường", "oily": "dầu"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="+", required=True)
    args = ap.parse_args()
    labels = json.loads((T / "labels.json").read_text(encoding="utf-8"))
    device = "cuda" if torch.cuda.is_available() else "cpu"
    faces = {}
    for name in labels:
        im = Image.open(T / name).convert("RGB")
        im.thumbnail((1280, 1280))
        faces[name] = crop_face(im)[0]

    for mdir in args.models:
        meta = json.loads((Path(mdir) / "skin_type.json").read_text(encoding="utf-8"))
        TR.CLASSES[:] = meta["classes"]
        model = TR.build_model(meta["arch"], pretrained=False)
        model.load_state_dict(torch.load(Path(mdir) / "skin_type.pt", map_location="cpu"))
        model.to(device).eval()
        tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                                 transforms.Normalize(meta["mean"], meta["std"])])
        ok, lines = 0, []
        for name, lab in labels.items():
            x = tf(faces[name]).unsqueeze(0).to(device)
            with torch.no_grad():
                pr = TR.predict_logits(model, x, tta=True)[0].cpu()
            pred = meta["classes"][int(pr.argmax())]
            ok += pred == lab["skin_type"]
            lines.append(f"    {'ĐÚNG' if pred == lab['skin_type'] else 'SAI '} thật={VI[lab['skin_type']]:<8} "
                         f"đoán={VI[pred]:<8} ({float(pr.max()):.0%})  {name[:45]}")
        print(f"\n== {Path(mdir).name}: test dataset {meta['test_acc']:.1%} | selfie thật {ok}/{len(labels)}")
        print("\n".join(lines))


if __name__ == "__main__":
    main()
