"""
Vẽ toàn bộ biểu đồ chứng minh quá trình train / đánh giá -> ai-service/reports/*.png

    .venv/Scripts/python make_report.py

Nguồn dữ liệu (đều là kết quả chạy thật):
    runs/mnv3_roboflow_leak/   MobileNetV3, chia Roboflow gốc (bị rò rỉ)
    runs/mnv3_group/           MobileNetV3, chia theo ảnh gốc
    runs/convnext_face/        ConvNeXt-Tiny + cắt mặt (model đang dùng) + reports/logs/convnext_face.log
    reports/results_extra.json kết quả linear probe & Gemini
    models/metric_calibration.json  chỉ số đo trên ảnh theo loại da
"""

import json
import re
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image

from train import CLASSES, read_split, source_name

ROOT = Path(__file__).parent
RUNS = ROOT / "runs"
OUT = ROOT / "reports"
DATA = Path(r"C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass")

# Bảng màu tham chiếu (đã kiểm định CVD) — màu theo loại da cố định ở mọi biểu đồ
SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"]
CLASS_COLOR = dict(zip(CLASSES, SERIES))
VI = {"combination": "Hỗn hợp", "dry": "Khô", "normal": "Thường", "oily": "Dầu"}
INK, INK2, MUTED, GRID, SURFACE = "#0b0b0b", "#52514e", "#8a8984", "#e6e5e0", "#fcfcfb"
GOOD, BAD = "#008300", "#c62828"

plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK2,
    "xtick.color": INK2, "ytick.color": INK2, "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.8,
    "axes.axisbelow": True, "axes.spines.top": False, "axes.spines.right": False,
    "figure.facecolor": SURFACE, "axes.facecolor": SURFACE, "savefig.facecolor": SURFACE,
    "axes.titleweight": "bold", "axes.titlesize": 11, "axes.titlecolor": INK, "legend.frameon": False,
})


def load_run(name):
    d = RUNS / name
    meta = json.loads((d / "skin_type.json").read_text(encoding="utf-8"))
    preds_path = d / "test_predictions.json"
    preds = json.loads(preds_path.read_text(encoding="utf-8")) if preds_path.exists() else []
    return meta, preds


def parse_log_history(path):
    hist = []
    for m in re.finditer(r"Epoch (\d+)/\d+\s+loss=([\d.]+)\s+val_acc=([\d.]+)%", path.read_text(encoding="utf-8")):
        hist.append({"epoch": int(m[1]), "loss": float(m[2]), "val_acc": float(m[3]) / 100})
    return hist


def save(fig, name):
    # Hình của báo cáo cũ (phiên bản 1-2) nằm riêng trong reports/bao_cao_cu/
    (OUT / "bao_cao_cu").mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / "bao_cao_cu" / name, dpi=160, bbox_inches="tight")
    plt.close(fig)
    print("  ->", name)


# ── 1. Dataset ────────────────────────────────────────────────────────────────
def fig_dataset():
    splits = {s: read_split(DATA / s) for s in ("train", "valid", "test")}
    fig, ax = plt.subplots(figsize=(8, 3.6))
    x = np.arange(3)
    w = 0.2
    for i, c in enumerate(CLASSES):
        vals = [sum(1 for _, l in splits[s] if l == i) for s in splits]
        bars = ax.bar(x + (i - 1.5) * w, vals, w - 0.02, color=CLASS_COLOR[c], label=VI[c])
        ax.bar_label(bars, fontsize=8, color=INK2, padding=2)
    ax.set_xticks(x, [f"{s}\n({len(r)} ảnh)" for s, r in splits.items()])
    ax.set_ylabel("Số ảnh")
    ax.set_title("Dataset Roboflow “Skin Type” — số ảnh theo loại da (export gốc)")
    ax.legend(ncols=4, loc="upper right")
    ax.grid(axis="x", visible=False)
    save(fig, "01_dataset.png")


# ── 2. Rò rỉ dữ liệu ────────────────────────────────────────────────────────────
def fig_leakage():
    tr = {}
    for p, _ in read_split(DATA / "train"):
        tr.setdefault(source_name(p), []).append(p)
    test = read_split(DATA / "test")
    test_src = {source_name(p) for p, _ in test}
    leaked = sum(1 for s in test_src if s in tr)

    fig = plt.figure(figsize=(10, 4.4))
    gs = fig.add_gridspec(3, 6, width_ratios=[1, 1, 1, 0.15, 1.6, 0.05])
    picks = [r for r in test if source_name(r[0]) in tr][::60][:3]
    for row, (p, _) in enumerate(picks):
        imgs = [p] + tr[source_name(p)][:2]
        for col, q in enumerate(imgs):
            ax = fig.add_subplot(gs[row, col])
            ax.imshow(Image.open(q).convert("RGB"))
            ax.set_xticks([]), ax.set_yticks([])
            for s in ax.spines.values():
                s.set_visible(True), s.set_color(BAD if col == 0 else GRID), s.set_linewidth(2 if col == 0 else 1)
            if row == 0:
                ax.set_title("Ảnh TEST" if col == 0 else f"Bản trong TRAIN #{col}", fontsize=9)
    ax = fig.add_subplot(gs[:, 4])
    vals = [leaked / len(test_src) * 100, 0]
    bars = ax.bar(["Chia Roboflow\n(gốc)", "Chia theo\nảnh gốc (đã sửa)"], vals, color=[BAD, GOOD], width=0.55)
    ax.bar_label(bars, labels=[f"{leaked}/{len(test_src)}\n({vals[0]:.1f}%)", "0%"], color=INK, padding=3)
    ax.set_ylim(0, 105)
    ax.set_ylabel("% ảnh gốc của TEST có bản sao trong TRAIN")
    ax.set_title("Rò rỉ dữ liệu giữa train và test")
    ax.grid(axis="x", visible=False)
    fig.suptitle("Ảnh test chỉ là ảnh train bị xoay / đổi sáng → đánh giá trên chia gốc là ảo",
                 fontweight="bold", color=INK, y=1.02)
    save(fig, "02_leakage.png")
    return leaked, len(test_src)


# ── 3. Đường cong học ─────────────────────────────────────────────────────────
def fig_curves(runs):
    fig, axes = plt.subplots(2, len(runs), figsize=(4.2 * len(runs), 6.2), sharex="col")
    for j, (title, hist) in enumerate(runs):
        ep = [h["epoch"] for h in hist]
        ax = axes[0, j]
        if "train_acc" in hist[0]:
            ax.plot(ep, [h["train_acc"] * 100 for h in hist], color=SERIES[0], lw=2, marker="o", ms=4, label="Train")
        ax.plot(ep, [h["val_acc"] * 100 for h in hist], color=SERIES[1], lw=2, marker="o", ms=4, label="Validation")
        if "train_acc" not in hist[0]:
            ax.text(ep[-1], 92, "log lần train này chỉ ghi\nloss và val_acc", ha="right", va="top", fontsize=8,
                    color=MUTED)
        ax.axhline(25, color=MUTED, ls="--", lw=1)
        ax.text(ep[-1], 26, "đoán bừa 25%", ha="right", fontsize=8, color=MUTED)
        ax.set_ylim(0, 100)
        ax.set_title(title)
        if j == 0:
            ax.set_ylabel("Độ chính xác (%)")
        ax.legend(loc="lower right" if j == 0 else "upper left", fontsize=8)
        ax2 = axes[1, j]
        ax2.plot(ep, [h["loss"] for h in hist], color=SERIES[2], lw=2, marker="o", ms=4)
        ax2.set_xlabel("Epoch")
        if j == 0:
            ax2.set_ylabel("Loss (train)")
    fig.suptitle("Quá trình train theo từng epoch", fontweight="bold", color=INK)
    fig.tight_layout()
    save(fig, "03_training_curves.png")


# ── 4. Ma trận nhầm lẫn ────────────────────────────────────────────────────────
def fig_confusions(runs):
    fig, axes = plt.subplots(1, len(runs), figsize=(4.3 * len(runs), 4.2))
    for ax, (title, cm) in zip(axes, runs):
        cm = np.array(cm)
        norm = cm / cm.sum(1, keepdims=True)
        ax.imshow(norm, cmap="Blues", vmin=0, vmax=1)
        for i in range(4):
            for k in range(4):
                ax.text(k, i, f"{cm[i, k]}\n{norm[i, k]:.0%}", ha="center", va="center", fontsize=8,
                        color="white" if norm[i, k] > 0.55 else INK)
        ax.set_xticks(range(4), [VI[c] for c in CLASSES])
        ax.set_yticks(range(4), [VI[c] for c in CLASSES])
        ax.set_xlabel("Model dự đoán")
        ax.set_ylabel("Nhãn thật")
        ax.grid(False)
        acc = np.trace(cm) / cm.sum()
        ax.set_title(f"{title}\nĐúng {np.trace(cm)}/{cm.sum()} = {acc:.1%}")
    fig.suptitle("Ma trận nhầm lẫn trên tập test (đường chéo = đoán đúng)", fontweight="bold", color=INK)
    fig.tight_layout()
    save(fig, "04_confusion_matrices.png")


# ── 5. Precision / Recall / F1 ────────────────────────────────────────────────
def per_class(cm):
    cm = np.array(cm)
    rows = []
    for i in range(4):
        tp = cm[i, i]
        prec = tp / max(cm[:, i].sum(), 1)
        rec = tp / max(cm[i].sum(), 1)
        f1 = 0 if tp == 0 else 2 * prec * rec / (prec + rec)
        rows.append((prec, rec, f1, int(cm[i].sum())))
    return rows


def fig_per_class(cm, title):
    rows = per_class(cm)
    fig, ax = plt.subplots(figsize=(8, 3.6))
    x = np.arange(4)
    w = 0.26
    for k, (lab, col) in enumerate([("Precision", SERIES[0]), ("Recall", SERIES[1]), ("F1", SERIES[2])]):
        bars = ax.bar(x + (k - 1) * w, [r[k] * 100 for r in rows], w - 0.03, color=col, label=lab)
        ax.bar_label(bars, fmt="%.0f", fontsize=8, color=INK2, padding=2)
    ax.set_xticks(x, [f"{VI[c]}\n(n={r[3]})" for c, r in zip(CLASSES, rows)])
    ax.set_ylim(0, 100)
    ax.set_ylabel("%")
    ax.set_title(title)
    ax.legend(ncols=3, loc="upper right")
    ax.grid(axis="x", visible=False)
    save(fig, "05_per_class_metrics.png")
    return rows


# ── 6. So sánh phương pháp ────────────────────────────────────────────────────
def fig_methods(methods):
    fig, ax = plt.subplots(figsize=(8.5, 3.9))
    names = [m[0] for m in methods][::-1]
    vals = [m[1] * 100 for m in methods][::-1]
    leak = [m[2] for m in methods][::-1]
    bars = ax.barh(names, vals, color=[BAD if l else SERIES[0] for l in leak], height=0.6)
    for b, l in zip(bars, leak):
        if l:
            b.set_hatch("//")
            b.set_edgecolor(SURFACE)
    ax.bar_label(bars, labels=[f"{v:.1f}%" + ("  (ảo — rò rỉ)" if l else "") for v, l in zip(vals, leak)],
                 padding=4, color=INK, fontsize=9)
    ax.axvline(25, color=MUTED, ls="--", lw=1)
    ax.text(25.8, len(methods) - 0.55, "đoán bừa = 25%", color=MUTED, fontsize=8, va="bottom")
    ax.set_ylim(-0.6, len(methods) - 0.1)
    ax.set_xlim(0, 105)
    ax.set_xlabel("Độ chính xác trên tập test (%)")
    ax.set_title("So sánh các phương pháp phân loại loại da")
    ax.grid(axis="y", visible=False)
    save(fig, "06_method_comparison.png")


# ── 7. Ảnh mẫu + dự đoán ──────────────────────────────────────────────────────
def fig_predictions(preds, title):
    from faces import crop_face
    rng = np.random.default_rng(7)
    picks = []
    for c in CLASSES:  # 3 đúng + 3 sai mỗi lớp nếu có
        ok = [p for p in preds if p["true"] == c and p["pred"] == c]
        bad = [p for p in preds if p["true"] == c and p["pred"] != c]
        picks += list(rng.choice(ok, min(3, len(ok)), replace=False)) + list(rng.choice(bad, min(3, len(bad)), replace=False))
    fig, axes = plt.subplots(4, 6, figsize=(13, 11.5))
    for ax, p in zip(axes.flat, picks):
        img, _ = crop_face(Image.open(p["file"]))
        ax.imshow(img)
        ax.set_xticks([]), ax.set_yticks([])
        good = p["true"] == p["pred"]
        for s in ax.spines.values():
            s.set_visible(True), s.set_color(GOOD if good else BAD), s.set_linewidth(3)
        conf = p["probs"][p["pred"]]
        ax.set_title(f"{'✓ ĐÚNG' if good else '✗ SAI'}\nThật: {VI[p['true']]}\nĐoán: {VI[p['pred']]} ({conf:.0%})",
                     fontsize=8.5, color=GOOD if good else BAD, linespacing=1.3)
        ax.grid(False)
    fig.suptitle(f"Ví dụ dự đoán trên ảnh test chưa từng thấy — {title}", fontweight="bold", color=INK)
    fig.tight_layout()
    save(fig, "07_prediction_samples.png")


# ── 8. Độ tin cậy ─────────────────────────────────────────────────────────────
def fig_confidence(preds):
    ok = [p["probs"][p["pred"]] * 100 for p in preds if p["true"] == p["pred"]]
    bad = [p["probs"][p["pred"]] * 100 for p in preds if p["true"] != p["pred"]]
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.4), sharey=True)
    bins = np.arange(25, 101, 5)
    for ax, vals, col, lab in [(axes[0], ok, GOOD, f"Dự đoán ĐÚNG (n={len(ok)})"),
                               (axes[1], bad, BAD, f"Dự đoán SAI (n={len(bad)})")]:
        ax.hist(vals, bins=bins, color=col, edgecolor=SURFACE, linewidth=2)
        ax.axvline(np.mean(vals), color=INK, ls="--", lw=1)
        ax.text(np.mean(vals) + 1, ax.get_ylim()[1] * 0.9, f"TB {np.mean(vals):.0f}%", fontsize=8, color=INK)
        ax.set_title(lab)
        ax.set_xlabel("Độ tin cậy của model (%)")
        ax.grid(axis="x", visible=False)
    axes[0].set_ylabel("Số ảnh")
    fig.suptitle("Model tự tin gần như nhau khi đúng và khi sai → độ tin cậy không giúp lọc kết quả",
                 fontweight="bold", color=INK, fontsize=10)
    fig.tight_layout()
    save(fig, "08_confidence.png")


# ── 9. Chỉ số đo trên ảnh theo loại da ────────────────────────────────────────
def fig_measured():
    calib = json.loads((ROOT / "models" / "metric_calibration.json").read_text(encoding="utf-8"))
    means = calib["class_means"]
    metrics = ["shine", "redness", "roughness", "unevenness", "spots"]
    vi = {"shine": "Độ bóng", "redness": "Độ đỏ", "roughness": "Độ sần", "unevenness": "Không đều màu",
          "spots": "Đốm tối"}
    fig, ax = plt.subplots(figsize=(9, 3.6))
    x = np.arange(len(metrics))
    w = 0.2
    for i, c in enumerate(CLASSES):
        ax.bar(x + (i - 1.5) * w, [means[c][m] for m in metrics], w - 0.02, color=CLASS_COLOR[c], label=VI[c])
    ax.axhline(50, color=MUTED, ls="--", lw=1)
    ax.set_xticks(x, [vi[m] for m in metrics])
    ax.set_ylim(0, 80)
    ax.set_ylabel("Phân vị trung bình (0-100)")
    ax.set_title(f"Chỉ số đo trực tiếp trên {calib['images']} ảnh, trung bình theo nhãn loại da của dataset")
    ax.legend(ncols=4, loc="upper right")
    ax.grid(axis="x", visible=False)
    save(fig, "09_measured_by_class.png")
    return means


def main():
    OUT.mkdir(exist_ok=True)
    extra = json.loads((OUT / "results_extra.json").read_text(encoding="utf-8"))
    leak_meta, leak_preds = load_run("mnv3_roboflow_leak")
    grp_meta, grp_preds = load_run("mnv3_group")
    cnx_meta, cnx_preds = load_run("convnext_face")
    cnx_hist = parse_log_history(OUT / "logs" / "convnext_face.log")

    print("Vẽ biểu đồ:")
    fig_dataset()
    leaked, n_src = fig_leakage()
    fig_curves([
        ("MobileNetV3 — chia Roboflow (rò rỉ)", leak_meta["history"]),
        ("MobileNetV3 — chia theo ảnh gốc", grp_meta["history"]),
        ("ConvNeXt-Tiny + cắt mặt (đang dùng)", cnx_hist),
    ])
    fig_confusions([
        ("MobileNetV3 — chia Roboflow (rò rỉ)", leak_meta["confusion"]),
        ("MobileNetV3 — chia theo ảnh gốc", grp_meta["confusion"]),
        ("ConvNeXt-Tiny + cắt mặt", cnx_meta["confusion"]),
    ])
    pc = fig_per_class(cnx_meta["confusion"], "Precision / Recall / F1 từng loại da — ConvNeXt-Tiny + cắt mặt")
    methods = [
        ("MobileNetV3 (chia Roboflow)", leak_meta["test_acc"], True),
        ("MobileNetV3", grp_meta["test_acc"], False),
        ("ConvNeXt-Tiny + cắt mặt", cnx_meta["test_acc"], False),
        ("ConvNeXt đặc trưng cố định\n+ phân loại tuyến tính", extra["linear_probe"]["test_acc"], False),
        ("Đặc trưng cố định + cắt mặt", extra["linear_probe_face"]["test_acc"], False),
        (f"Gemini 3.1 Flash-Lite ({extra['gemini']['n']} ảnh)", extra["gemini"]["test_acc"], False),
    ]
    fig_methods(methods)
    fig_predictions(cnx_preds, "ConvNeXt-Tiny + cắt mặt")
    fig_confidence(cnx_preds)
    fig_measured()

    summary = {
        "leakage": {"leaked_sources": leaked, "test_sources": n_src},
        "methods": [{"name": n.replace("\n", " "), "test_acc": a, "leaky": l} for n, a, l in methods],
        "convnext_per_class": {c: {"precision": round(r[0], 3), "recall": round(r[1], 3), "f1": round(r[2], 3),
                                   "n": r[3]} for c, r in zip(CLASSES, pc)},
        "runs": {k: {kk: m.get(kk) for kk in ("arch", "face_crop", "split", "train_images", "test_images",
                                             "epochs", "best_epoch", "val_acc", "test_acc", "macro_f1",
                                             "confusion", "trained_at")}
                 for k, m in [("mnv3_roboflow_leak", leak_meta), ("mnv3_group", grp_meta), ("convnext_face", cnx_meta)]},
        "convnext_history": cnx_hist,
    }
    (OUT / "summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    print("  -> summary.json")


if __name__ == "__main__":
    main()
