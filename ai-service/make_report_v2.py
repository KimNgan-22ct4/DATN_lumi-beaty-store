"""
Biểu đồ phiên bản 2 (24/10/2026): model loại da mới + model tình trạng da + test trên selfie thật.

    .venv/Scripts/python make_report_v2.py      -> reports/10_*.png ... 17_*.png

Nguồn số liệu (đều là kết quả chạy thật):
    runs/v2_convnext/        loại da, dataset_skintype_vit_final_crop
    runs/cond_v1_convnext/   tình trạng da v1 (+ shortcut_check.json)
    runs/cond_v2_convnext/   tình trạng da v2
    data/conditions_v1_summary.json, data/conditions_v2_summary.json   quy trình lọc dữ liệu
    reports/results_real_world.json                                    test trên selfie thật
"""

import json
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import make_report as R  # dùng chung bảng màu, phong cách, hàm save
from make_report import BAD, GOOD, INK, INK2, MUTED, SERIES, SURFACE, plt

ROOT = Path(__file__).parent
RUNS, DATA, OUT = ROOT / "runs", ROOT / "data", ROOT / "reports"
VI_COND = {"acne": "Mụn", "dark_spots": "Đốm nâu", "normal": "Bình thường", "redness": "Đỏ da", "wrinkles": "Nếp nhăn"}
VI_TYPE = R.VI
ROBOFLOW_FACE = Path(r"C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass/test")


def meta(run):
    return json.loads((RUNS / run / "skin_type.json").read_text(encoding="utf-8"))


def preds(run):
    return json.loads((RUNS / run / "test_predictions.json").read_text(encoding="utf-8"))


def label_of(classes):
    return [VI_COND.get(c, VI_TYPE.get(c, c)) for c in classes]


# 10. Quy trình lọc dữ liệu tình trạng da
def fig_funnel():
    s1 = json.loads((DATA / "conditions_v1_summary.json").read_text(encoding="utf-8"))
    st = s1["stats"]
    steps = [
        ("Ảnh gốc SKIN_PROJECT_CLEANED2", st["ảnh gốc"], None),
        ("Bỏ lớp chàm (tay, chân)", -st["bỏ: lớp chàm"], BAD),
        ("Bỏ ảnh augment sẵn (aug_*)", -st["bỏ: ảnh augment sẵn"], BAD),
        ("Bỏ ảnh Roboflow cũ (nhãn kém)", -st["bỏ: ảnh Roboflow cũ"], BAD),
        ("Bỏ ảnh trùng / gần trùng (pHash)", -st["bỏ: ảnh trùng / gần trùng"] - st.get("bỏ: ảnh quá nhỏ", 0), BAD),
        ("Bỏ ảnh cơ thể (CLIP)", -st["bỏ: CLIP nhận là cơ thể"], BAD),
        ("Thêm ảnh mặt da thường", st["thêm: ảnh da thường (mặt thật)"], GOOD),
        ("Bộ dữ liệu sạch v1", s1["final_total"], None),
    ]
    fig, ax = plt.subplots(figsize=(9.5, 4.2))
    run, ys = 0, list(range(len(steps)))[::-1]
    for y, (lab, v, col) in zip(ys, steps):
        if col is None:
            ax.barh(y, v, color=SERIES[0], height=0.6)
            ax.text(v + 80, y, f"{v:,}".replace(",", "."), va="center", color=INK, fontsize=9, fontweight="bold")
            run = v
        else:
            left = run + min(v, 0)
            ax.barh(y, abs(v), left=left, color=col, height=0.6)
            ax.text(max(run, run + v) + 80, y, f"{'+' if v > 0 else '−'}{abs(v):,}".replace(",", "."), va="center",
                    color=INK2, fontsize=9)
            run += v
    ax.set_yticks(ys, [s[0] for s in steps])
    ax.set_xlabel("Số ảnh")
    ax.set_xlim(0, 10000)
    ax.set_title("Lọc dữ liệu tình trạng da: 8.823 → 2.121 ảnh sạch, chỉ giữ ảnh liên quan đến mặt")
    ax.grid(axis="y", visible=False)
    R.save(fig, "10_v2_data_funnel.png")


# 11. Đường cong train
def fig_curves():
    runs = [("Loại da (dataset mới)", "v2_convnext"), ("Tình trạng da v1", "cond_v1_convnext"),
            ("Tình trạng da v2", "cond_v2_convnext")]
    fig, axes = plt.subplots(2, 3, figsize=(12.6, 6.2), sharex="col")
    for j, (title, run) in enumerate(runs):
        h = meta(run)["history"]
        ep = [x["epoch"] for x in h]
        ax = axes[0, j]
        ax.plot(ep, [x["train_acc"] * 100 for x in h], color=SERIES[0], lw=2, marker="o", ms=4, label="Train")
        ax.plot(ep, [x["val_acc"] * 100 for x in h], color=SERIES[1], lw=2, marker="o", ms=4, label="Validation")
        chance = 100 / len(meta(run)["classes"])
        ax.axhline(chance, color=MUTED, ls="--", lw=1)
        ax.text(ep[-1], chance + 1.5, f"đoán bừa {chance:.0f}%", ha="right", fontsize=8, color=MUTED)
        ax.set_ylim(0, 100)
        ax.set_title(title)
        ax.legend(loc="lower right", fontsize=8)
        if j == 0:
            ax.set_ylabel("Độ chính xác (%)")
        axes[1, j].plot(ep, [x["loss"] for x in h], color=SERIES[2], lw=2, marker="o", ms=4)
        axes[1, j].set_xlabel("Epoch")
        if j == 0:
            axes[1, j].set_ylabel("Loss (train)")
    fig.suptitle("Quá trình train phiên bản 2 (ConvNeXt-Tiny, GPU GTX 1650)", fontweight="bold", color=INK)
    fig.tight_layout()
    R.save(fig, "11_v2_training_curves.png")


# 12. Ma trận nhầm lẫn
def fig_confusions():
    runs = [("Loại da (dataset mới)", "v2_convnext"), ("Tình trạng da v1", "cond_v1_convnext"),
            ("Tình trạng da v2", "cond_v2_convnext")]
    fig, axes = plt.subplots(1, 3, figsize=(15, 4.9))
    for ax, (title, run) in zip(axes, runs):
        m = meta(run)
        cm = np.array(m["confusion"])
        norm = cm / cm.sum(1, keepdims=True)
        n = len(cm)
        ax.imshow(norm, cmap="Blues", vmin=0, vmax=1)
        for i in range(n):
            for k in range(n):
                ax.text(k, i, f"{cm[i, k]}\n{norm[i, k]:.0%}", ha="center", va="center", fontsize=8,
                        color="white" if norm[i, k] > 0.55 else INK)
        labs = label_of(m["classes"])
        ax.set_xticks(range(n), labs, rotation=20)
        ax.set_yticks(range(n), labs)
        ax.set_xlabel("Model dự đoán")
        ax.set_ylabel("Nhãn thật")
        ax.grid(False)
        ax.set_title(f"{title}\nĐúng {np.trace(cm)}/{cm.sum()} = {np.trace(cm) / cm.sum():.1%}")
    fig.suptitle("Ma trận nhầm lẫn trên tập test của dataset (ảnh chưa từng thấy)", fontweight="bold", color=INK)
    fig.tight_layout()
    R.save(fig, "12_v2_confusion_matrices.png")


# 13. Precision / Recall / F1
def fig_per_class():
    fig, axes = plt.subplots(1, 2, figsize=(13, 3.9), gridspec_kw={"width_ratios": [4, 5]})
    for ax, (title, run) in zip(axes, [("Loại da", "v2_convnext"), ("Tình trạng da v1 (đang dùng)", "cond_v1_convnext")]):
        m = meta(run)
        rows = R.per_class(m["confusion"]) if len(m["classes"]) == 4 else per_class_n(m["confusion"])
        x = np.arange(len(rows))
        w = 0.26
        for k, (lab, col) in enumerate([("Precision", SERIES[0]), ("Recall", SERIES[1]), ("F1", SERIES[2])]):
            bars = ax.bar(x + (k - 1) * w, [r[k] * 100 for r in rows], w - 0.03, color=col, label=lab)
            ax.bar_label(bars, fmt="%.0f", fontsize=7.5, color=INK2, padding=2)
        ax.set_xticks(x, [f"{l}\n(n={r[3]})" for l, r in zip(label_of(m["classes"]), rows)])
        ax.set_ylim(0, 110)
        ax.set_title(f"{title}: test {m['test_acc']:.1%}, macro F1 {m['macro_f1']:.3f}")
        ax.legend(ncols=3, loc="upper right", fontsize=8)
        ax.grid(axis="x", visible=False)
    axes[0].set_ylabel("%")
    fig.tight_layout()
    R.save(fig, "13_v2_per_class.png")


def per_class_n(cm):
    cm = np.array(cm)
    out = []
    for i in range(len(cm)):
        tp = cm[i, i]
        p = tp / max(cm[:, i].sum(), 1)
        r = tp / max(cm[i].sum(), 1)
        out.append((p, r, 0 if tp == 0 else 2 * p * r / (p + r), int(cm[i].sum())))
    return out


# 14. Kiểm tra đường tắt (che ảnh)
def fig_shortcut():
    sc = json.loads((RUNS / "cond_v1_convnext" / "shortcut_check.json").read_text(encoding="utf-8"))
    from shortcut_check import mask
    import csv
    rows = [r for r in csv.DictReader(open(DATA / "conditions_v1_manifest.csv", encoding="utf-8"))
            if r["split"] == "test" and r["class"] == "acne" and float(r["clip_face"]) > 0.95]
    sample = DATA / "conditions_v1" / "test" / "acne" / rows[0]["file"]
    img = Image.open(sample).convert("RGB").resize((220, 220))
    fig = plt.figure(figsize=(11, 3.6))
    gs = fig.add_gridspec(1, 4, width_ratios=[1, 1, 1, 2.4])
    for i, (mode, lab) in enumerate([("none", "Ảnh nguyên vẹn"), ("center", "Che giữa 60%"), ("border", "Che viền")]):
        ax = fig.add_subplot(gs[0, i])
        ax.imshow(mask(img, mode))
        ax.set_title(lab, fontsize=9)
        ax.set_xticks([]), ax.set_yticks([])
        ax.grid(False)
    ax = fig.add_subplot(gs[0, 3])
    vals = [sc["none"] * 100, sc["center"] * 100, sc["border"] * 100]
    bars = ax.bar(["Nguyên vẹn", "Che giữa\n(che watermark)", "Che viền\n(chỉ còn da)"], vals,
                  color=[SERIES[0], SERIES[1], SERIES[2]], width=0.55)
    ax.bar_label(bars, labels=[f"{v:.1f}%" for v in vals], padding=3, color=INK)
    ax.axhline(20, color=MUTED, ls="--", lw=1)
    ax.text(-0.4, 21.5, "đoán bừa 20%", ha="left", fontsize=8, color=MUTED)
    ax.set_ylim(0, 105)
    ax.set_ylabel("Độ chính xác test (%)")
    ax.set_title("Che viền vẫn 90,3% → model nhìn vào da, không dựa watermark/nền")
    ax.grid(axis="x", visible=False)
    fig.tight_layout()
    R.save(fig, "14_v2_shortcut_check.png")


# 15. Ví dụ dự đoán tình trạng da
def fig_predictions():
    pr = preds("cond_v1_convnext")
    classes = meta("cond_v1_convnext")["classes"]
    rng = random.Random(5)
    fig, axes = plt.subplots(len(classes), 5, figsize=(11, 12.5))
    cells = []
    for r, c in enumerate(classes):  # mỗi hàng đúng 1 lớp: 3 đúng + tối đa 2 sai
        ok = [p for p in pr if p["true"] == c and p["pred"] == c]
        bad = [p for p in pr if p["true"] == c and p["pred"] != c]
        row = rng.sample(ok, min(3, len(ok))) + rng.sample(bad, min(2, len(bad)))
        for k in range(5):
            if k < len(row):
                cells.append((axes[r, k], row[k]))
            else:
                axes[r, k].axis("off")
    for ax, p in cells:
        ax.imshow(Image.open(p["file"]).convert("RGB").resize((220, 220)))
        ax.set_xticks([]), ax.set_yticks([])
        good = p["true"] == p["pred"]
        for s in ax.spines.values():
            s.set_visible(True), s.set_color(GOOD if good else BAD), s.set_linewidth(3)
        ax.set_title(f"{'✓ ĐÚNG' if good else '✗ SAI'}\nThật: {VI_COND[p['true']]}\n"
                     f"Đoán: {VI_COND[p['pred']]} ({p['probs'][p['pred']]:.0%})",
                     fontsize=8.5, color=GOOD if good else BAD, linespacing=1.3)
        ax.grid(False)
    fig.suptitle("Ví dụ dự đoán của model tình trạng da v1 trên tập test (cố ý chọn 3 đúng + 2 sai mỗi lớp)",
                 fontweight="bold", color=INK)
    fig.tight_layout()
    R.save(fig, "15_v2_prediction_samples.png")


# 16. Cắt vùng da: cũ vs mới
def fig_regions():
    import faces
    candidates = sorted(ROBOFLOW_FACE.glob("normal_*.jpg"))
    img = None
    for p in candidates:
        im = Image.open(p).convert("RGB").resize((448, 448))
        det = faces.detect_face(im)
        if det is not None and det[1] is not None:
            img = im
            break
    face, _ = faces.crop_face(img)
    old = faces.face_regions(face)
    new, _ = faces.skin_regions(img)
    names = ["trán", "má trái", "má phải", "cằm"]
    fig, axes = plt.subplots(2, 5, figsize=(11.5, 5))
    for row, (lab, src, regs) in enumerate([("Cũ: Haar + tỉ lệ cố định", face, old),
                                            ("Mới: YuNet + điểm mốc mắt/mũi/miệng", img, new)]):
        disp = src.copy()
        if row == 1:
            (x, y, w, h), lm = faces.detect_face(img)
            d = ImageDraw.Draw(disp)
            for px, py in lm:
                d.ellipse([px - 4, py - 4, px + 4, py + 4], fill=(235, 104, 52))
        axes[row, 0].imshow(disp)
        axes[row, 0].set_ylabel(lab.replace(": ", ":\n"), fontsize=9, fontweight="bold", color=INK)
        for c, n in enumerate(names):
            ax = axes[row, c + 1]
            if n in regs:
                ax.imshow(regs[n].resize((160, 160)))
            ax.set_title(n, fontsize=9)
        for ax in axes[row]:
            ax.set_xticks([]), ax.set_yticks([])
            ax.grid(False)
    fig.suptitle("Cắt vùng da để chấm riêng từng vùng (ảnh minh họa: Roboflow Skin Type, CC BY 4.0)",
                 fontweight="bold", color=INK)
    fig.tight_layout()
    R.save(fig, "16_v2_region_cropping.png")


# 17. Test trên selfie thật
def fig_real_world():
    rw = json.loads((OUT / "results_real_world.json").read_text(encoding="utf-8"))
    fig, axes = plt.subplots(1, 2, figsize=(13.5, 4.4))
    # (a) dataset test vs selfie thật
    ax = axes[0]
    labels = ["Tình trạng da v1", "Tình trạng da v2"]
    ds = [meta("cond_v1_convnext")["test_acc"] * 100, meta("cond_v2_convnext")["test_acc"] * 100]
    m47 = rw["input_modes_47"]
    real = [m47["cond_v1"]["Cắt vùng (YuNet)"]["ok"] / m47["total"] * 100,
            m47["cond_v2"]["Cắt vùng (YuNet)"]["ok"] / m47["total"] * 100]
    x = np.arange(2)
    b1 = ax.bar(x - 0.2, ds, 0.38, color=SERIES[0], label="Tập test dataset (ảnh lâm sàng)")
    b2 = ax.bar(x + 0.2, real, 0.38, color=SERIES[1], label="13 selfie thật (47 ô có/không)")
    ax.bar_label(b1, fmt="%.1f%%", padding=2, fontsize=9)
    ax.bar_label(b2, fmt="%.0f%%", padding=2, fontsize=9)
    base = m47["baseline_ok"] / m47["total"] * 100
    ax.axhline(base, color=BAD, ls="--", lw=1)
    ax.text(-0.45, base + 2, f"luôn trả lời 'không' = {base:.0f}%", ha="left", fontsize=8, color=BAD)
    ax.set_xticks(x, labels)
    ax.set_ylim(0, 110)
    ax.set_ylabel("Độ chính xác (%)")
    ax.set_title("Khoảng cách giữa ảnh lâm sàng và ảnh selfie điện thoại")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.12), ncols=2, fontsize=8)
    ax.grid(axis="x", visible=False)
    # (b) cách đưa ảnh vào model (v1)
    ax = axes[1]
    modes = list(m47["cond_v1"])
    tp = [m47["cond_v1"][k]["tp"] for k in modes]
    fp = [m47["cond_v1"][k]["fp"] for k in modes]
    y = np.arange(len(modes))[::-1]
    a = ax.barh(y + 0.2, tp, 0.38, color=GOOD, label=f"Phát hiện đúng (trên {m47['positives']} tình trạng có thật)")
    b = ax.barh(y - 0.2, fp, 0.38, color=BAD, label=f"Báo nhầm (trên {m47['negatives']} ô không có)")
    ax.bar_label(a, padding=3, fontsize=9)
    ax.bar_label(b, padding=3, fontsize=9)
    ax.set_yticks(y, modes)
    ax.set_xlim(0, 25)
    ax.set_xlabel("Số ô")
    ax.set_title("Model v1: cả khuôn mặt gần như không phát hiện được gì; cắt vùng phát hiện 10/22")
    ax.legend(loc="lower right", fontsize=8)
    ax.grid(axis="y", visible=False)
    fig.tight_layout()
    R.save(fig, "17_v2_real_world.png")


def main():
    print("Vẽ biểu đồ phiên bản 2:")
    fig_funnel()
    fig_curves()
    fig_confusions()
    fig_per_class()
    fig_shortcut()
    fig_predictions()
    fig_regions()
    fig_real_world()


if __name__ == "__main__":
    main()
