"""
Gửi vài ảnh trong tập test tới service đang chạy để kiểm tra /predict.

    .venv/Scripts/python test_predict.py --data "C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass" --n 3
"""

import argparse
import base64
import json
import random
import urllib.request
from pathlib import Path

from train import CLASSES, read_split


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--n", type=int, default=3, help="Số ảnh mỗi lớp")
    ap.add_argument("--url", default="http://localhost:8000/predict")
    args = ap.parse_args()

    rows = read_split(Path(args.data) / "test")
    rng = random.Random(7)
    correct = total = 0
    for ci, cls in enumerate(CLASSES):
        picks = [r for r in rows if r[1] == ci]
        for path, _ in rng.sample(picks, min(args.n, len(picks))):
            b64 = "data:image/jpeg;base64," + base64.b64encode(path.read_bytes()).decode()
            req = urllib.request.Request(
                args.url,
                data=json.dumps({"images": [b64]}).encode(),
                headers={"Content-Type": "application/json"},
            )
            res = json.loads(urllib.request.urlopen(req).read())
            ok = res["skinType"] == cls
            correct += ok
            total += 1
            print(f"{'OK ' if ok else 'SAI'} thật={cls:<12} đoán={res['skinType']:<12} ({res['confidence']:.0%})")
    print(f"\nĐúng {correct}/{total}")


if __name__ == "__main__":
    main()
