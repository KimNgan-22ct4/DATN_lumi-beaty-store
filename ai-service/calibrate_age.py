"""
Hiệu chỉnh tuổi Gemini đoán (reports/age_eval.json) để tuổi hiển thị THẤP HƠN tuổi thật khoảng 3–4 năm.

  1. Hồi quy đơn điệu (isotonic, thuật toán PAV) tuổi thật theo tuổi Gemini đoán: Gemini đoán X -> tuổi thật trung
     bình của những người được đoán quanh X (sửa lỗi Gemini kéo mọi người về tuổi giữa: trẻ bị đoán già, già bị đoán trẻ).
  2. Trừ thêm OFFSET năm (mặc định 3,5) để tuổi hiển thị thấp hơn tuổi thật 3–4 năm.
Đánh giá bằng kiểm tra chéo 5 phần (bảng hiệu chỉnh học trên 4/5, chấm trên 1/5 chưa thấy), theo từng nhóm tuổi.

    .venv/Scripts/python calibrate_age.py --model gemini-2.5-flash-lite
In ra bảng điểm nút (tuổi Gemini -> tuổi sau hiệu chỉnh, chưa trừ OFFSET) để chép vào backend.
"""

import argparse
import json
import random
from pathlib import Path

ROOT = Path(__file__).parent
GROUPS = [(0, 24, "18–24"), (25, 34, "25–34"), (35, 49, "35–49"), (50, 200, "50+")]


def pav(xs, ys):
    """Isotonic tăng dần: trả về danh sách điểm nút (x, y) đã gộp theo x."""
    pts = {}
    for x, y in zip(xs, ys):
        pts.setdefault(x, []).append(y)
    blocks = [[x, x, sum(v), len(v)] for x, v in sorted(pts.items())]  # [x_đầu, x_cuối, tổng y, số mẫu]
    out = []
    for b in blocks:
        out.append(b)
        while len(out) > 1 and out[-2][2] / out[-2][3] > out[-1][2] / out[-1][3]:
            b2 = out.pop(); b1 = out.pop()
            out.append([b1[0], b2[1], b1[2] + b2[2], b1[3] + b2[3]])
    knots = []
    for x0, x1, s, n in out:
        y = s / n
        knots.append((x0, y))
        if x1 != x0:
            knots.append((x1, y))
    return knots


def apply(knots, x):
    """Nội suy tuyến tính giữa các nút; ngoài khoảng thì đi song song (độ dốc 1) để không bị chặn trần/sàn."""
    if x <= knots[0][0]:
        return knots[0][1] - (knots[0][0] - x)
    if x >= knots[-1][0]:
        return knots[-1][1] + (x - knots[-1][0])
    for (x0, y0), (x1, y1) in zip(knots, knots[1:]):
        if x0 <= x <= x1:
            return y0 if x1 == x0 else y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return x


def report(name, rows):
    err = [p - t for t, p in rows]
    out = [f"{name}: sai TB {sum(map(abs, err)) / len(err):.2f} | lệch TB {sum(err) / len(err):+.2f}"
           f" | lệch trong [-5, -2]: {sum(-5 <= e <= -2 for e in err)}/{len(err)} | cao hơn tuổi thật: {sum(e > 0 for e in err)}"]
    for lo, hi, g in GROUPS:
        e = [p - t for t, p in rows if lo <= t <= hi]
        if e:
            out.append(f"      {g:>6} tuổi ({len(e):>3}): lệch TB {sum(e) / len(e):+.2f}, sai TB {sum(map(abs, e)) / len(e):.2f}")
    print("\n".join(out))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--offset", type=float, default=3.5)
    ap.add_argument("--data", default=str(ROOT / "reports" / "age_eval.json"))
    args = ap.parse_args()
    items = [i for i in json.loads(Path(args.data).read_text(encoding="utf-8"))["items"] if i.get(args.model) is not None]
    t = [i["true_age"] for i in items]
    p = [round(i[args.model]) for i in items]
    print(f"{args.model}: {len(items)} ảnh")
    report("  Gemini thô (web hiện tại)", list(zip(t, p)))

    # Kiểm tra chéo 5 phần
    idx = list(range(len(items))); random.Random(42).shuffle(idx)
    cv_cal = [None] * len(items)
    for k in range(5):
        te = set(idx[k::5])
        knots = pav([p[i] for i in idx if i not in te], [t[i] for i in idx if i not in te])
        for i in te:
            cv_cal[i] = apply(knots, p[i])
    report("  Hiệu chỉnh (kiểm tra chéo, chưa trừ)", list(zip(t, cv_cal)))
    report(f"  Hiệu chỉnh − {args.offset:g} năm (kiểm tra chéo)", [(a, b - args.offset) for a, b in zip(t, cv_cal)])

    knots = pav(p, t)
    print("\nĐiểm nút (tuổi Gemini -> tuổi sau hiệu chỉnh, chưa trừ OFFSET), học trên toàn bộ ảnh:")
    print("  [" + ", ".join(f"[{x:g}, {y:.1f}]" for x, y in knots) + "]")


if __name__ == "__main__":
    main()
