"""
So sánh 2 kiến trúc (ConvNeXt-Tiny và EfficientNet-B0) train trên CÙNG dữ liệu, cùng epoch / lr:
độ chính xác, macro F1, F1 từng lớp, số tham số, dung lượng file, tốc độ dự đoán (CPU + GPU).

    .venv/Scripts/python compare_archs.py
Kết quả: reports/arch_compare.json (+ in bảng ra màn hình)
"""

import json
import time
from pathlib import Path

import torch
from torchvision import models

ROOT = Path(__file__).parent
PAIRS = {
    "Loại da (4 lớp)": {"ConvNeXt-Tiny": "runs/v2_convnext", "EfficientNet-B0": "runs/v2_effb0"},
    "Tình trạng da (5 lớp)": {"ConvNeXt-Tiny": "runs/cond_v1_convnext", "EfficientNet-B0": "runs/cond_v1_effb0"},
}
BUILD = {"convnext_tiny": models.convnext_tiny, "efficientnet_b0": models.efficientnet_b0}


def per_class_f1(conf):
    out = []
    for i in range(len(conf)):
        tp = conf[i][i]
        fp = sum(conf[r][i] for r in range(len(conf))) - tp
        fn = sum(conf[i]) - tp
        out.append(0.0 if tp == 0 else 2 * tp / (2 * tp + fp + fn))
    return out


@torch.no_grad()
def latency_ms(model, device, runs=30):
    model = model.to(device).eval()
    x = torch.randn(1, 3, 224, 224, device=device)
    for _ in range(5):  # khởi động
        model(x)
    if device == "cuda":
        torch.cuda.synchronize()
    t0 = time.perf_counter()
    for _ in range(runs):
        model(x)
    if device == "cuda":
        torch.cuda.synchronize()
    return (time.perf_counter() - t0) / runs * 1000


def main():
    torch.set_num_threads(4)
    speed = {}
    for arch, fn in BUILD.items():
        m = fn(weights=None)
        speed[arch] = {
            "params_m": round(sum(p.numel() for p in m.parameters()) / 1e6, 2),
            "cpu_ms": round(latency_ms(m, "cpu"), 1),
            "gpu_ms": round(latency_ms(m, "cuda"), 1) if torch.cuda.is_available() else None,
        }

    result = {}
    for task, runs in PAIRS.items():
        result[task] = {}
        for name, run in runs.items():
            meta = json.loads((ROOT / run / "skin_type.json").read_text(encoding="utf-8"))
            f1s = per_class_f1(meta["confusion"])
            hist = meta.get("history", [])
            result[task][name] = {
                "run": run,
                "arch": meta["arch"],
                "train_images": meta["train_images"],
                "test_images": meta["test_images"],
                "epochs": meta["epochs"],
                "best_epoch": meta["best_epoch"],
                "val_acc": meta["val_acc"],
                "test_acc": meta["test_acc"],
                "macro_f1": meta["macro_f1"],
                "f1_per_class": {c: round(v, 3) for c, v in zip(meta["classes"], f1s)},
                "final_train_acc": hist[-1]["train_acc"] if hist else None,
                "confusion": meta["confusion"],
                "classes": meta["classes"],
                "file_mb": round((ROOT / run / "skin_type.pt").stat().st_size / 1e6, 1),
                **speed[meta["arch"]],
            }

    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "reports" / "arch_compare.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")

    for task, rows in result.items():
        print(f"\n== {task}")
        print(f"{'Model':<16}{'Test acc':>9}{'Macro F1':>9}{'Val acc':>8}{'Epoch tốt':>10}{'Tham số':>9}{'File MB':>8}{'CPU ms':>8}{'GPU ms':>8}")
        for name, r in rows.items():
            print(f"{name:<16}{r['test_acc']:>9.1%}{r['macro_f1']:>9.3f}{r['val_acc']:>8.1%}{r['best_epoch']:>10}"
                  f"{r['params_m']:>8}M{r['file_mb']:>8}{r['cpu_ms']:>8}{str(r['gpu_ms']):>8}")
        print("F1 từng lớp:")
        for name, r in rows.items():
            print(f"  {name:<16}", "  ".join(f"{c}={v:.2f}" for c, v in r["f1_per_class"].items()))


def plot(result, path):
    """Hình so sánh cho báo cáo: 4 ô nhỏ (độ chính xác, macro F1, số tham số, tốc độ CPU); mỗi ô một thang đo."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    BLUE, ORANGE = "#2a78d6", "#eb6834"  # đã kiểm tra an toàn cho người mù màu (dataviz validator)
    INK, INK2, GRID, SURF = "#0b0b0b", "#52514e", "#e6e4df", "#fcfcfb"
    plt.rcParams.update({
        "font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK2,
        "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
        "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.facecolor": SURF, "axes.titleweight": "bold",
        "axes.titlesize": 11, "axes.titlecolor": INK,
    })
    models_ = ["ConvNeXt-Tiny", "EfficientNet-B0"]
    colors = {"ConvNeXt-Tiny": BLUE, "EfficientNet-B0": ORANGE}
    tasks = list(result)
    short = {t: t.split(" (")[0] for t in tasks}

    fig, axes = plt.subplots(2, 2, figsize=(10, 6.4))
    w = 0.36

    def bars(ax, groups, values, fmt, ymax, title):
        for mi, m in enumerate(models_):
            xs = [gi + (mi - 0.5) * (w + 0.02) for gi in range(len(groups))]
            vs = [values[g][m] for g in groups]
            ax.bar(xs, vs, width=w, color=colors[m], label=m, zorder=2)
            for x, v in zip(xs, vs):
                ax.text(x, v + ymax * 0.015, fmt(v), ha="center", va="bottom", fontsize=9, color=INK)
        ax.set_xticks(range(len(groups)), [short.get(g, g) for g in groups])
        ax.set_ylim(0, ymax)
        ax.set_title(title, loc="left")
        ax.grid(axis="y", color=GRID, lw=0.8, zorder=0)
        ax.tick_params(length=0)

    acc = {t: {m: result[t][m]["test_acc"] * 100 for m in models_} for t in tasks}
    f1 = {t: {m: result[t][m]["macro_f1"] for m in models_} for t in tasks}
    bars(axes[0, 0], tasks, acc, lambda v: f"{v:.1f}%".replace(".", ","), 105, "Độ chính xác trên tập test (%)")
    bars(axes[0, 1], tasks, f1, lambda v: f"{v:.3f}".replace(".", ","), 1.05, "Macro F1 trên tập test")

    first = result[tasks[0]]
    size = {"Số tham số": {m: first[m]["params_m"] for m in models_}}
    cpu = {"Thời gian 1 ảnh (CPU)": {m: first[m]["cpu_ms"] for m in models_}}
    bars(axes[1, 0], list(size), size, lambda v: f"{v:.1f} triệu".replace(".", ","), 33, "Số tham số (triệu) — thấp hơn là nhẹ hơn")
    bars(axes[1, 1], list(cpu), cpu, lambda v: f"{v:.0f} ms", 80, "Thời gian dự đoán 1 ảnh trên CPU (ms)")
    for ax in axes[1]:
        ax.set_xticks([])  # tiêu đề ô đã ghi đại lượng, không cần nhãn trục x

    handles, labels = axes[0, 0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper center", ncol=2, frameon=False, bbox_to_anchor=(0.5, 1.0), fontsize=10)
    fig.tight_layout(rect=(0, 0, 1, 0.95), h_pad=2.2)
    fig.savefig(path, dpi=160)
    plt.close(fig)


if __name__ == "__main__":
    main()
    plot(json.loads((ROOT / "reports" / "arch_compare.json").read_text(encoding="utf-8")),
         ROOT / "reports" / "08_so_sanh_kien_truc.png")
    print("Đã vẽ reports/08_so_sanh_kien_truc.png")
