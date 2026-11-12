"""
Kiểm tra model đang chạy (ai-service :8000) trên bộ ảnh thật người Việt (data/real_test_vn).
Bộ này CHỈ dùng để test, không đưa vào dữ liệu train, để đo được độ chính xác thật trên selfie.

    .venv/Scripts/python test_real_vn.py

Nhãn trong data/real_test_vn/labels.json lấy từ tên file người dùng đặt.
Tình trạng tính là "phát hiện" khi xác suất ở một vùng mặt bất kỳ >= 0.5.
"""

import base64
import io
import json
import urllib.request
from pathlib import Path

from PIL import Image

T = Path(__file__).parent / "data" / "real_test_vn"
URL = "http://localhost:8000/predict"
VI = {"combination": "hỗn hợp", "dry": "khô", "normal": "thường", "oily": "dầu",
      "acne": "mụn", "dark_spots": "đốm nâu", "redness": "đỏ da", "wrinkles": "nếp nhăn"}
CONDS = ["acne", "dark_spots", "redness", "wrinkles"]


def predict_http(im):
    """Gọi ai-service đang chạy (giống web)."""
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    body = json.dumps({"images": ["data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()]}).encode()
    res = json.loads(urllib.request.urlopen(
        urllib.request.Request(URL, body, {"Content-Type": "application/json"}), timeout=60).read())
    c = res.get("conditions") or {}
    return res["skinType"], res["confidence"], c.get("probabilities", {}), c.get("where", {})


def make_local_predictor(cond_dir):
    """Chấm tình trạng da bằng model trong thư mục `cond_dir`, cắt vùng bằng faces.skin_regions (giống server)."""
    import torch
    from torchvision import transforms

    import train as TR
    from faces import skin_regions

    meta = json.loads((Path(cond_dir) / "skin_type.json").read_text(encoding="utf-8"))
    TR.CLASSES[:] = meta["classes"]
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = TR.build_model(meta["arch"], pretrained=False)
    model.load_state_dict(torch.load(Path(cond_dir) / "skin_type.pt", map_location="cpu"))
    model.to(device).eval()
    tf = transforms.Compose([transforms.Resize((meta["img_size"], meta["img_size"])), transforms.ToTensor(),
                             transforms.Normalize(meta["mean"], meta["std"])])

    def predict(im):
        regs, _ = skin_regions(im)
        x = torch.stack([tf(r) for r in regs.values()]).to(device)
        with torch.no_grad():
            pr = TR.predict_logits(model, x, tta=True).cpu()
        names = list(regs)
        probs = {c: float(pr[:, i].max()) for i, c in enumerate(meta["classes"])}
        where = {c: names[int(pr[:, i].argmax())] for i, c in enumerate(meta["classes"])}
        return None, None, probs, where

    return predict


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--cond-model-dir", default=None,
                    help="Chấm tình trạng da bằng model trong thư mục này (không qua ai-service); bỏ qua loại da")
    ap.add_argument("--threshold", type=float, default=0.5)
    args = ap.parse_args()
    predict = make_local_predictor(args.cond_model_dir) if args.cond_model_dir else predict_http

    labels = json.loads((T / "labels.json").read_text(encoding="utf-8"))
    type_ok = cond_ok = cond_total = 0
    per_cond = {k: [0, 0] for k in CONDS}
    for name, lab in labels.items():
        im = Image.open(T / name).convert("RGB")
        im.thumbnail((1280, 1280))
        skin_type, conf, probs, where = predict(im)

        print(f"\n{name}  {lab.get('note', '')}")
        if skin_type is not None:
            ok_type = skin_type == lab["skin_type"]
            type_ok += ok_type
            print(f"  Loại da: thật={VI[lab['skin_type']]:<8} model={VI[skin_type]:<8} "
                  f"({conf:.0%}) [{'ĐÚNG' if ok_type else 'SAI'}]")
        for k in CONDS:
            truth = k in lab["conditions"]
            found = probs.get(k, 0) >= args.threshold
            cond_ok += truth == found
            cond_total += 1
            per_cond[k][0] += truth == found
            per_cond[k][1] += 1
            flag = "ĐÚNG" if truth == found else "SAI "
            print(f"  [{flag}] {VI[k]:<9} thật={'có' if truth else 'không':<6} "
                  f"model={probs.get(k, 0):.0%} ({where.get(k, '-')})")
    n = len(labels)
    print("\nTheo tình trạng: " + " | ".join(f"{VI[k]} {ok}/{tot}" for k, (ok, tot) in per_cond.items()))
    print(("" if args.cond_model_dir else f"Loại da đúng: {type_ok}/{n} | ")
          + f"Tình trạng (có/không) đúng: {cond_ok}/{cond_total} = {cond_ok / cond_total:.0%}")


if __name__ == "__main__":
    main()
