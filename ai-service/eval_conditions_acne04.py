"""
Kiểm tra độc lập model tình trạng da đang chạy trên ACNE04 (không train, không sửa model).

    .venv/Scripts/python eval_conditions_acne04.py

ACNE04: ảnh mặt người Á Đông có mụn, phân mức theo số nốt (levle0 ít -> levle3 nhiều).
Mọi ảnh đều có mụn nên chỉ đo được độ nhạy: model có nhận ra mụn không.
Chấm đúng cách server dùng: theo vùng trán/má/cằm (YuNet), lấy xác suất cao nhất trong các vùng.
"""

import collections
import json
import re
from pathlib import Path

from PIL import Image

import server

ROOT = Path(__file__).parent
IMG_DIR = ROOT / "data/external/acne04/Classification/Classification/JPEGImages"
OUT = ROOT / "reports/acne04_external_test.json"

classes = server.cond[0]["classes"]
tot = collections.Counter()
acne_50 = collections.Counter()
top_acne = collections.Counter()
tops = collections.defaultdict(collections.Counter)
no_face = 0
rows = []

files = sorted(IMG_DIR.glob("*.jpg"))
for i, path in enumerate(files):
    level = re.match(r"levle(\d)", path.name).group(1)
    img = Image.open(path).convert("RGB")
    img.thumbnail((1280, 1280))
    res = server.predict_conditions([img])
    probs = res["probabilities"]
    # Tình trạng được báo: lớp có xác suất cao nhất trong số các lớp bất thường, so với "normal"
    regions = res["regions"]
    no_face += regions[0]["region"] == "toàn ảnh"
    region_tops = [max(r["probs"], key=r["probs"].get) for r in regions]
    best = collections.Counter(region_tops).most_common(1)[0][0]
    tot[level] += 1
    acne_50[level] += probs["acne"] >= 0.5
    top_acne[level] += "acne" in region_tops
    tops[level][best] += 1
    rows.append({"file": path.name, "level": int(level), "acne": probs["acne"], "where": res["where"]["acne"],
                 "region_tops": region_tops})
    if (i + 1) % 200 == 0:
        print(f"{i + 1}/{len(files)}", flush=True)

summary = {
    "images": len(files),
    "no_face_or_region": int(no_face),
    "per_level": {
        lv: {
            "n": tot[lv],
            "acne_prob_ge_50_pct": round(100 * acne_50[lv] / tot[lv], 1),
            "any_region_top_acne_pct": round(100 * top_acne[lv] / tot[lv], 1),
            "most_common_region_label": dict(tops[lv]),
        }
        for lv in sorted(tot)
    },
    "overall_acne_prob_ge_50_pct": round(100 * sum(acne_50.values()) / len(files), 1),
    "overall_any_region_top_acne_pct": round(100 * sum(top_acne.values()) / len(files), 1),
}
OUT.write_text(json.dumps({"summary": summary, "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=1))
