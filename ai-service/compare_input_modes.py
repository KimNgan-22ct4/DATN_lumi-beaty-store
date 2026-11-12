"""
So sánh cách đưa ảnh selfie vào model tình trạng da (cả mặt / nguyên ảnh / cắt vùng / kết hợp)
trên ảnh thật: 8 ảnh người Việt (data/real_test_vn) + 5 ảnh mẫu Nexdata. Chỉ đánh giá, không train.

    .venv/Scripts/python compare_input_modes.py --models runs/cond_v1_convnext runs/cond_v2_convnext
"""

import argparse
import json
from pathlib import Path

import torch
from PIL import Image
from torchvision import transforms

import train as TR
from faces import crop_face, skin_regions

REAL = Path(__file__).parent / "data" / "real_test_vn"
NEX = Path(r"C:/Users/LAPTOP MSI/Downloads/26090-Images-Human-Facial-Skin-Defects-Data-main/"
           r"26090-Images-Human-Facial-Skin-Defects-Data-main")
CONDS = ["acne", "dark_spots", "redness", "wrinkles"]


def load_tests():
    tests = []
    for name, lab in json.loads((REAL / "labels.json").read_text(encoding="utf-8")).items():
        tests.append((REAL / name, {c: c in lab["conditions"] for c in CONDS}))
    flags = ["acne", "acne_marks", "stains", "wrinkles", "dark_circles"]
    for p in sorted(NEX.glob("*.jpg")):
        f = dict(zip(flags, map(int, p.stem.split("_")[-5:])))
        # Nexdata không có nhãn đỏ da -> bỏ qua đỏ da cho các ảnh này
        tests.append((p, {"acne": bool(f["acne"]), "dark_spots": bool(f["stains"]), "wrinkles": bool(f["wrinkles"])}))
    return tests


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="+", required=True)
    ap.add_argument("--threshold", type=float, default=0.5)
    args = ap.parse_args()
    tests = load_tests()
    device = "cuda" if torch.cuda.is_available() else "cpu"

    # Chuẩn bị ảnh 1 lần cho mọi cách
    inputs = []
    for p, truth in tests:
        im = Image.open(p).convert("RGB")
        im.thumbnail((1280, 1280))
        face, _ = crop_face(im)
        regs, _ = skin_regions(im)
        inputs.append({"face": [face], "image": [im], "regions": list(regs.values()) or [im],
                       "face+regions": [face] + list(regs.values()), "truth": truth})

    for mdir in args.models:
        meta = json.loads((Path(mdir) / "skin_type.json").read_text(encoding="utf-8"))
        TR.CLASSES[:] = meta["classes"]
        model = TR.build_model(meta["arch"], pretrained=False)
        model.load_state_dict(torch.load(Path(mdir) / "skin_type.pt", map_location="cpu"))
        model.to(device).eval()
        tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                                 transforms.Normalize(meta["mean"], meta["std"])])
        print(f"\n===== {Path(mdir).name} =====")
        print(f"  {'cách đưa ảnh':<14} {'tổng':>10}   " + "   ".join(f"{c:<14}" for c in CONDS)
              + "   phát hiện đúng / báo nhầm")
        for mode in ("face", "image", "regions", "face+regions"):
            ok = tot = tp = pos = fp = neg = 0
            per = {c: [0, 0] for c in CONDS}
            for inp in inputs:
                x = torch.stack([tf(i) for i in inp[mode]]).to(device)
                with torch.no_grad():
                    pr = TR.predict_logits(model, x, tta=True).cpu().max(0).values
                for c, truth in inp["truth"].items():
                    found = float(pr[meta["classes"].index(c)]) >= args.threshold
                    ok += found == truth
                    tot += 1
                    per[c][0] += found == truth
                    per[c][1] += 1
                    if truth:
                        pos += 1
                        tp += found
                    else:
                        neg += 1
                        fp += found
            print(f"  {mode:<14} {ok:>3}/{tot} {ok / tot:>4.0%}   "
                  + "   ".join(f"{per[c][0]:>2}/{per[c][1]:<11}" for c in CONDS)
                  + f"   {tp}/{pos} có thật | {fp}/{neg} không có")
    print("\nMốc so sánh: luôn trả lời 'không có' -> đúng mọi ô 'không có', sai mọi ô 'có'.")


if __name__ == "__main__":
    main()
