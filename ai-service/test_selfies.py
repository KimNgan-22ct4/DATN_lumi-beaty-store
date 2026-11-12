"""
Test model tình trạng da trên ảnh selfie thật (5 ảnh mẫu Nexdata, chỉ dùng để kiểm tra, KHÔNG train).

    .venv/Scripts/python test_selfies.py --model-dir runs/cond_v1_convnext

Tên file Nexdata: <id>_<chủng tộc>_<giới>_<tuổi>_<acne>_<acne marks>_<stains>_<wrinkles>_<dark circles>.jpg
(thứ tự 5 cờ 0/1 suy ra từ README, chưa có tài liệu xác nhận).
Mỗi ảnh: cắt mặt -> chia 4 vùng (trán, má trái, má phải, cằm) + cả mặt -> lấy xác suất cao nhất theo vùng.
"""

import argparse
import json
from pathlib import Path

import torch
from PIL import Image, ImageDraw
from torchvision import transforms

import train as T
from faces import crop_face, face_regions
from train import build_model

NEXDATA = Path(r"C:/Users/LAPTOP MSI/Downloads/26090-Images-Human-Facial-Skin-Defects-Data-main/"
               r"26090-Images-Human-Facial-Skin-Defects-Data-main")
FLAGS = ["acne", "acne_marks", "stains", "wrinkles", "dark_circles"]
# Ánh xạ nhãn Nexdata -> lớp của model (acne_marks, dark_circles: model không có lớp tương ứng)
FLAG_TO_CLASS = {"acne": "acne", "stains": "dark_spots", "wrinkles": "wrinkles"}


def regions(face: Image.Image):
    """4 vùng da (dùng chung với server) + cả mặt để so sánh."""
    return {**face_regions(face), "cả mặt": face}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model-dir", required=True)
    args = ap.parse_args()
    d = Path(args.model_dir)
    meta = json.loads((d / "skin_type.json").read_text(encoding="utf-8"))
    classes = meta["classes"]
    device = "cuda" if torch.cuda.is_available() else "cpu"
    # build_model lấy số lớp từ danh sách CLASSES dùng chung -> đặt đúng lớp của model đã lưu
    T.CLASSES[:] = classes
    model = build_model(meta["arch"], pretrained=False)
    model.load_state_dict(torch.load(d / "skin_type.pt", map_location="cpu"))
    model.to(device).eval()
    tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                             transforms.Normalize(meta["mean"], meta["std"])])

    sheet_rows = []
    for p in sorted(NEXDATA.glob("*.jpg")):
        flags = dict(zip(FLAGS, map(int, p.stem.split("_")[-5:])))
        img = Image.open(p).convert("RGB")
        img.thumbnail((1600, 1600))
        face, found = crop_face(img)
        regs = regions(face)
        with torch.no_grad():
            x = torch.stack([tf(r) for r in regs.values()]).to(device)
            pr = ((model(x).float().softmax(1) + model(torch.flip(x, dims=[3])).float().softmax(1)) / 2).cpu()
        per_region = {name: {c: round(float(v), 3) for c, v in zip(classes, row)} for name, row in zip(regs, pr)}
        top = {name: max(v, key=v.get) for name, v in per_region.items()}
        print(f"\n{p.name}  (tìm thấy mặt: {found})")
        print("  Nhãn Nexdata:", ", ".join(f"{k}={v}" for k, v in flags.items()))
        for name, probs in per_region.items():
            print(f"  {name:<8} -> {top[name]:<11} " + "  ".join(f"{c}:{v:.2f}" for c, v in probs.items()))
        for flag, cls in FLAG_TO_CLASS.items():
            hit = any(v[cls] >= 0.5 for v in per_region.values())
            print(f"  [{'KHỚP' if hit == bool(flags[flag]) else 'LỆCH'}] {flag}={flags[flag]} | model thấy {cls} ở vùng nào >=0.5: {hit}")
        sheet_rows.append((p.name, regs, top))

    # Ảnh tổng hợp các vùng da + dự đoán
    W = 150
    sheet = Image.new("RGB", (W * 5, len(sheet_rows) * (W + 30)), "white")
    dr = ImageDraw.Draw(sheet)
    for r, (name, regs, top) in enumerate(sheet_rows):
        for c, (rname, im) in enumerate(regs.items()):
            sheet.paste(im.resize((W, W)), (c * W, r * (W + 30)))
            dr.text((c * W + 3, r * (W + 30) + W + 2), f"{rname}: {top[rname]}", fill="black")
        dr.text((3, r * (W + 30) + W + 15), name[:40], fill="gray")
    out = d / "selfie_test.jpg"
    sheet.save(out)
    print(f"\nĐã lưu ảnh tổng hợp: {out}")


if __name__ == "__main__":
    main()
