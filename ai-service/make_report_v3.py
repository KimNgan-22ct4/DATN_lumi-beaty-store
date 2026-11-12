"""
Biểu đồ bổ sung (24/10/2026): tổng hợp dữ liệu train, ảnh trùng / rò rỉ, thí nghiệm gộp Roboflow, tuổi da.

    .venv/Scripts/python data_summary.py     # đo trùng / rò rỉ -> reports/data_summary.json
    .venv/Scripts/python make_report_v3.py   # -> reports/18_*.png ... 21_*.png
"""

import json
from pathlib import Path

import numpy as np

import make_report as R
from make_report import BAD, GOOD, INK, INK2, MUTED, SERIES, plt

OUT = Path(__file__).parent / "reports"
DS = json.loads((OUT / "data_summary.json").read_text(encoding="utf-8"))
V3 = json.loads((OUT / "results_v3.json").read_text(encoding="utf-8"))
NAMES = {"skin_type": "Loại da\n(đang dùng)", "conditions": "Tình trạng da v1\n(đang dùng)",
         "skin_type_combined": "Loại da gộp Roboflow\n(thí nghiệm)"}


# 18. Số ảnh train / valid / test của từng model
def fig_counts():
    keys = list(NAMES)
    fig, ax = plt.subplots(figsize=(9, 3.9))
    x = np.arange(len(keys))
    w = 0.26
    for k, (s, lab, col) in enumerate([("train", "Train (model học)", SERIES[0]), ("valid", "Valid (chọn epoch)", SERIES[1]),
                                        ("test", "Test (chấm điểm)", SERIES[2])]):
        vals = [DS[key]["counts"][s] for key in keys]
        bars = ax.bar(x + (k - 1) * w, vals, w - 0.03, color=col, label=lab)
        ax.bar_label(bars, labels=[f"{v:,}".replace(",", ".") for v in vals], padding=2, fontsize=8.5, color=INK2)
    ax.set_xticks(x, [f"{NAMES[k]}\nTổng {DS[k]['total']:,}".replace(",", ".") for k in keys])
    ax.set_ylabel("Số ảnh")
    ax.set_ylim(0, 3000)
    ax.set_title("Số ảnh dữ liệu của từng model")
    ax.legend(ncols=3, loc="upper left", fontsize=8.5)
    ax.grid(axis="x", visible=False)
    R.save(fig, "18_data_counts.png")


# 19. Ảnh trùng: trong train và giữa train -> valid/test (rò rỉ)
def fig_dups():
    keys = list(NAMES)
    fig, ax = plt.subplots(figsize=(9.5, 4))
    x = np.arange(len(keys))
    w = 0.26
    series = [("Trùng bên trong train\n(không làm sai điểm)", [DS[k]["dup_in_train_pct"] for k in keys],
               [DS[k]["dup_in_train"] for k in keys], SERIES[0]),
              ("Trùng train → valid\n(rò rỉ)", [DS[k]["leak_pct"]["valid"] for k in keys], [DS[k]["leak"]["valid"] for k in keys], SERIES[1]),
              ("Trùng train → test\n(rò rỉ, có thể làm đẹp điểm)", [DS[k]["leak_pct"]["test"] for k in keys],
               [DS[k]["leak"]["test"] for k in keys], BAD)]
    for k, (lab, pct, n, col) in enumerate(series):
        bars = ax.bar(x + (k - 1) * w, pct, w - 0.03, color=col, label=lab)
        ax.bar_label(bars, labels=[f"{p:.1f}%\n({c} ảnh)" for p, c in zip(pct, n)], padding=2, fontsize=8, color=INK2)
    ax.set_xticks(x, [NAMES[k] for k in keys])
    ax.set_ylabel("% số ảnh của tập đó")
    ax.set_ylim(0, 15)
    ax.set_title("Ảnh trùng (pHash ≤ 10, tính cả bản lật ngang và cùng ảnh gốc Roboflow)")
    ax.legend(ncols=3, loc="upper right", fontsize=8)
    ax.grid(axis="x", visible=False)
    R.save(fig, "19_duplicates_leakage.png")


# 20. Thí nghiệm gộp Roboflow
def fig_merge():
    m = V3["roboflow_merge"]
    fig, axes = plt.subplots(1, 2, figsize=(13, 4.2), gridspec_kw={"width_ratios": [1.25, 1]})
    ax = axes[0]
    steps = [("Ảnh Roboflow (kể cả bản augment)", m["roboflow_images"], None),
             ("Ảnh gốc khác nhau", m["roboflow_unique_sources"], None),
             ("Đã có sẵn trong train bộ chính", -m["already_in_main_train"], MUTED),
             ("Trùng valid/test bộ chính (chặn rò rỉ)", -(m["leak_blocked_same_source"] + m["leak_blocked_near_dup"]), BAD),
             ("Không thấy khuôn mặt (YuNet)", -m["no_face"], BAD),
             ("Trùng nhau trong Roboflow", -m["dup_inside_roboflow"], BAD),
             ("Thêm vào train", m["added"], GOOD)]
    ys = list(range(len(steps)))[::-1]
    for y, (lab, v, col) in zip(ys, steps):
        ax.barh(y, abs(v), color=col or SERIES[0], height=0.6)
        ax.text(abs(v) + 40, y, f"{'−' if v < 0 else ''}{abs(v):,}".replace(",", "."), va="center", fontsize=9, color=INK)
    ax.set_yticks(ys, [s[0] for s in steps])
    ax.set_xlim(0, 4800)
    ax.set_title("Lọc bộ Roboflow trước khi gộp vào model loại da")
    ax.grid(axis="y", visible=False)

    ax = axes[1]
    labels = ["Test sạch\n(185 ảnh)", "8 selfie thật\n(người Việt)"]
    cur = [m["current"]["clean_test_acc"] * 100, 4 / 8 * 100]
    com = [m["combined"]["clean_test_acc"] * 100, 2 / 8 * 100]
    x = np.arange(2)
    b1 = ax.bar(x - 0.2, cur, 0.38, color=SERIES[0], label="Hiện tại (1.600 ảnh train)")
    b2 = ax.bar(x + 0.2, com, 0.38, color=SERIES[1], label="Gộp Roboflow (2.660 ảnh train)")
    ax.bar_label(b1, labels=[f"{cur[0]:.1f}%", "4/8"], padding=2, fontsize=9)
    ax.bar_label(b2, labels=[f"{com[0]:.1f}%", "2/8"], padding=2, fontsize=9)
    ax.set_xticks(x, labels)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Độ chính xác (%)")
    ax.set_title("Thêm dữ liệu: tốt hơn trên test, kém hơn trên selfie")
    ax.legend(loc="upper right", fontsize=8)
    ax.grid(axis="x", visible=False)
    fig.tight_layout()
    R.save(fig, "20_roboflow_merge.png")


# 21. Tuổi da
def fig_age():
    a = V3["skin_age"]
    true = np.array(a["true_age"])
    fig, axes = plt.subplots(1, 2, figsize=(13, 4))
    ax = axes[0]
    labels = ["CLIP (trung vị)", "CLIP (cao nhất)", "Gemini (gốc)", "Gemini + hiệu chỉnh 3 năm"]
    errs = [np.array(a["clip_median_error"]), np.array(a["clip_argmax_error"]), np.array(a["gemini_raw_error"]),
            np.array(a["apparent_age_web"]) - true]
    mae = [np.abs(e).mean() for e in errs]
    bias = [e.mean() for e in errs]
    y = np.arange(len(labels))[::-1]
    bars = ax.barh(y, mae, color=[MUTED, MUTED, SERIES[1], GOOD], height=0.55)
    ax.bar_label(bars, labels=[f"sai TB {m_:.1f} năm (lệch {b:+.1f})" for m_, b in zip(mae, bias)], padding=4, fontsize=9)
    ax.set_yticks(y, labels)
    ax.set_xlim(0, 10)
    ax.set_xlabel("Sai số tuyệt đối trung bình so với tuổi thật (năm)")
    ax.set_title("Đoán tuổi nhìn từ ảnh trên 5 ảnh có tuổi thật")
    ax.grid(axis="y", visible=False)

    ax = axes[1]
    x = np.arange(len(true))
    ax.bar(x - 0.27, true, 0.26, color=SERIES[0], label="Tuổi thật")
    ax.bar(x, a["apparent_age_web"], 0.26, color=SERIES[2], label="Tuổi nhìn từ ảnh")
    b = ax.bar(x + 0.27, a["skin_age_web"], 0.26, color=SERIES[1], label="Tuổi da (+ dấu hiệu lão hóa)")
    ax.bar_label(b, fontsize=8, padding=2)
    ax.set_xticks(x, [f"Ảnh {i + 1}" for i in x])
    ax.set_ylim(0, 40)
    ax.set_ylabel("Tuổi")
    ax.set_title("Tuổi da trên web: không thấp hơn tuổi nhìn từ ảnh")
    ax.legend(loc="upper left", fontsize=8, ncols=3)
    ax.grid(axis="x", visible=False)
    fig.tight_layout()
    R.save(fig, "21_skin_age.png")


if __name__ == "__main__":
    print("Vẽ biểu đồ bổ sung:")
    fig_counts()
    fig_dups()
    fig_merge()
    fig_age()
