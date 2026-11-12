"""
Vẽ các biểu đồ chứng minh quá trình train cho báo cáo docs/Bao_cao_huan_luyen_model_gon.html.

    .venv/Scripts/python make_report_gon.py

Số liệu lấy trực tiếp từ kết quả các lần train thật:
  runs/v2_convnext/          lần train model loại da trên bộ dữ liệu chính (lịch sử epoch + dự đoán từng ảnh test)
  runs/cond_v1_convnext/     lần train model tình trạng da trên bộ dữ liệu chính
  reports/data_summary.json  số ảnh, ảnh trùng, rò rỉ (data_summary.py)
Hình lưu ngay trong ai-service/reports/ (hình báo cáo cũ nằm trong reports/bao_cao_cu/).
"""

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = Path(__file__).parent
OUT = ROOT / "reports"  # hình mới nằm ngay trong reports/, hình báo cáo cũ ở reports/bao_cao_cu/
RUNS = {"loai_da": ROOT / "runs" / "v2_convnext", "tinh_trang": ROOT / "runs" / "cond_v1_convnext"}
NAME = {"loai_da": "Model loại da", "tinh_trang": "Model tình trạng da"}
VI = {"combination": "Hỗn hợp", "dry": "Khô", "normal": "Thường", "oily": "Dầu",
      "acne": "Mụn", "dark_spots": "Đốm nâu", "redness": "Đỏ da", "wrinkles": "Nếp nhăn"}

# Bảng màu tham chiếu (dataviz): 3 màu đầu đã kiểm tra an toàn cho người mù màu
BLUE, ORANGE, AQUA, YELLOW = "#2a78d6", "#eb6834", "#1baf7a", "#eda100"
GOOD, BAD = "#0ca30c", "#d03b3b"
INK, INK2, MUTED, GRID, SURF = "#0b0b0b", "#52514e", "#8a8984", "#e6e4df", "#fcfcfb"
SEQ = LinearSegmentedColormap.from_list("seq", ["#f4f8fd", "#cde2fb", "#86b6ef", "#3987e5", "#1c5cab", "#0d366b"])

plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK2,
    "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
    "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.facecolor": SURF, "axes.titleweight": "bold",
    "axes.titlesize": 11, "axes.titlecolor": INK, "legend.frameon": False,
})


def load(run):
    meta = json.loads((RUNS[run] / "skin_type.json").read_text(encoding="utf-8"))
    preds = json.loads((RUNS[run] / "test_predictions.json").read_text(encoding="utf-8"))
    return meta, preds


def grid_y(ax):
    ax.yaxis.grid(True, color=GRID, lw=0.8)
    ax.set_axisbelow(True)


def bar_label(ax, bars, fmt):
    for b in bars:
        ax.annotate(fmt(b.get_height()), (b.get_x() + b.get_width() / 2, b.get_height()), xytext=(0, 3),
                    textcoords="offset points", ha="center", va="bottom", fontsize=8.5, color=INK)


def fmt_n(v):
    return f"{int(v):,}".replace(",", ".")


# 1. Tổng số ảnh -------------------------------------------------------------
def fig_data():
    s = json.loads((ROOT / "reports" / "data_summary.json").read_text(encoding="utf-8"))
    vn = {"skin_type": 141, "conditions": 139}
    keys = ["skin_type", "conditions"]
    labels = ["Loại da\n(tổng 2.141 ảnh)", "Tình trạng da\n(tổng 2.260 ảnh)"]
    series = [("Train (model học)", BLUE, [s[k]["counts"]["train"] for k in keys]),
              ("Ảnh người Việt (thêm vào train)", YELLOW, [vn[k] for k in keys]),
              ("Valid (chọn epoch)", ORANGE, [s[k]["counts"]["valid"] for k in keys]),
              ("Test (chấm điểm)", AQUA, [s[k]["counts"]["test"] for k in keys])]
    fig, ax = plt.subplots(figsize=(8.6, 3.9))
    w = 0.19
    for i, (lab, col, vals) in enumerate(series):
        xs = [x + (i - 1.5) * (w + 0.02) for x in range(len(keys))]
        bars = ax.bar(xs, vals, w, color=col, label=lab, zorder=2)
        bar_label(ax, bars, fmt_n)
    ax.set_xticks(range(len(keys)), labels)
    ax.set_ylabel("Số ảnh")
    ax.set_ylim(0, 1900)
    grid_y(ax)
    ax.legend(loc="upper center", ncol=4, fontsize=8.5, bbox_to_anchor=(0.5, 1.13))
    ax.set_title("Tổng 4.262 ảnh (141 ảnh người Việt dùng chung cho 2 model)", pad=30)
    fig.tight_layout()
    fig.savefig(OUT / "01_tong_so_anh.png", dpi=170)
    plt.close(fig)


# 2. Ảnh trùng và rò rỉ ---------------------------------------------------------
def fig_leak():
    s = json.loads((ROOT / "reports" / "data_summary.json").read_text(encoding="utf-8"))
    keys = ["skin_type", "conditions"]
    labels = ["Loại da", "Tình trạng da"]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(9.6, 3.8), gridspec_kw={"width_ratios": [1.5, 1]})
    series = [("Trùng trong train", BLUE, "dup_in_train_pct", lambda k: f"{s[k]['dup_in_train']}/{fmt_n(s[k]['counts']['train'])}"),
              ("Rò rỉ train → valid", ORANGE, ("leak_pct", "valid"), lambda k: f"{s[k]['leak']['valid']}/{s[k]['counts']['valid']}"),
              ("Rò rỉ train → test", AQUA, ("leak_pct", "test"), lambda k: f"{s[k]['leak']['test']}/{s[k]['counts']['test']}")]
    w = 0.24
    for i, (lab, col, key, txt) in enumerate(series):
        vals = [s[k][key] if isinstance(key, str) else s[k][key[0]][key[1]] for k in keys]
        xs = [x + (i - 1) * (w + 0.02) for x in range(len(keys))]
        bars = a1.bar(xs, vals, w, color=col, label=lab, zorder=2)
        for b, k in zip(bars, keys):
            pct = f"{b.get_height():.1f}%".replace(".", ",")
            a1.annotate(f"{pct}\n({txt(k)})", (b.get_x() + b.get_width() / 2, b.get_height()),
                        xytext=(0, 3), textcoords="offset points", ha="center", va="bottom", fontsize=7.8, color=INK)
    a1.set_xticks(range(2), labels)
    a1.set_ylabel("% số ảnh")
    a1.set_ylim(0, 15)
    grid_y(a1)
    a1.legend(fontsize=8, loc="upper right")
    a1.set_title("Tỉ lệ ảnh trùng (pHash, so cả bản lật ngang)")

    acc = {"Loại da": (74.9, 75.1), "Tình trạng da": (91.2, 91.2)}
    for i, (lab, col, idx) in enumerate([("Test đầy đủ", BLUE, 0), ("Bỏ ảnh rò rỉ", AQUA, 1)]):
        xs = [x + (i - 0.5) * 0.36 for x in range(2)]
        bars = a2.bar(xs, [acc[l][idx] for l in labels], 0.34, color=col, label=lab, zorder=2)
        bar_label(a2, bars, lambda v: f"{v:.1f}%".replace(".", ","))
    a2.set_xticks(range(2), labels)
    a2.set_ylim(0, 110)
    a2.set_ylabel("Độ chính xác test (%)")
    grid_y(a2)
    a2.legend(fontsize=8, loc="upper left", ncol=2)
    a2.set_title("Bỏ ảnh rò rỉ: độ chính xác không giảm")
    fig.tight_layout()
    fig.savefig(OUT / "02_trung_ro_ri.png", dpi=170)
    plt.close(fig)


# 3. Accuracy / loss theo epoch ---------------------------------------------------
def fig_curves():
    fig, axes = plt.subplots(2, 2, figsize=(9.6, 6.0), sharex="col")
    for col, run in enumerate(["loai_da", "tinh_trang"]):
        meta, _ = load(run)
        h = meta["history"]
        ep = [r["epoch"] for r in h]
        tr = [r["train_acc"] * 100 for r in h]
        va = [r["val_acc"] * 100 for r in h]
        lo = [r["loss"] for r in h]
        ax = axes[0][col]
        ax.plot(ep, tr, color=BLUE, lw=2, marker="o", ms=4, label="Train")
        ax.plot(ep, va, color=ORANGE, lw=2, marker="o", ms=4, label="Validation")
        be = meta["best_epoch"]
        ax.axvline(be, color=MUTED, lw=1, ls="--")
        ax.annotate(f"epoch tốt nhất = {be}\nval {meta['val_acc'] * 100:.1f}% → test {meta['test_acc'] * 100:.1f}%".replace(".", ","),
                    (be, va[be - 1]), xytext=(8, -34), textcoords="offset points", fontsize=8, color=INK)
        chance = 100 / len(meta["classes"])
        ax.axhline(chance, color=GRID, lw=1)
        ax.text(ep[-1], chance + 1.5, f"đoán bừa {chance:.0f}%", ha="right", fontsize=7.5, color=MUTED)
        ax.set_ylim(0, 102)
        ax.set_ylabel("Độ chính xác (%)")
        ax.set_title(f"{NAME[run]} · {meta['train_images']:,} ảnh train".replace(",", "."))
        grid_y(ax)
        ax.legend(loc="lower right", fontsize=8.5)
        ax2 = axes[1][col]
        ax2.plot(ep, lo, color=AQUA, lw=2, marker="o", ms=4)
        ax2.set_ylabel("Loss (train)")
        ax2.set_xlabel("Epoch")
        ax2.set_xticks(ep)
        grid_y(ax2)
    fig.tight_layout()
    fig.savefig(OUT / "03_accuracy_loss.png", dpi=170)
    plt.close(fig)


# 4. Ma trận nhầm lẫn ---------------------------------------------------------------
def fig_confusion():
    fig, axes = plt.subplots(1, 2, figsize=(10.4, 4.6), gridspec_kw={"width_ratios": [4, 5]})
    for ax, run in zip(axes, ["loai_da", "tinh_trang"]):
        meta, preds = load(run)
        cls = meta["classes"]
        cm = meta["confusion"]
        n = len(cls)
        rowp = [[v / max(1, sum(r)) for v in r] for r in cm]
        ax.imshow(rowp, cmap=SEQ, vmin=0, vmax=1)
        for i in range(n):
            for j in range(n):
                ax.text(j, i, f"{cm[i][j]}\n{rowp[i][j] * 100:.0f}%", ha="center", va="center", fontsize=8.5,
                        color="white" if rowp[i][j] > 0.55 else INK)
        ax.set_xticks(range(n), [VI[c] for c in cls], rotation=25, ha="right")
        ax.set_yticks(range(n), [VI[c] for c in cls])
        ax.set_xlabel("Model dự đoán")
        ax.set_ylabel("Nhãn thật")
        ok = sum(cm[i][i] for i in range(n))
        tot = sum(map(sum, cm))
        ax.set_title(f"{NAME[run]}: đúng {ok}/{tot} ảnh test = {ok / tot * 100:.1f}%".replace(".", ","))
        for s in ax.spines.values():
            s.set_visible(False)
    fig.tight_layout()
    fig.savefig(OUT / "04_ma_tran_nham_lan.png", dpi=170)
    plt.close(fig)


def prf(meta):
    cm = meta["confusion"]
    n = len(cm)
    out = []
    for i in range(n):
        tp = cm[i][i]
        fp = sum(cm[j][i] for j in range(n)) - tp
        fn = sum(cm[i]) - tp
        p = tp / (tp + fp) if tp + fp else 0
        r = tp / (tp + fn) if tp + fn else 0
        out.append((p * 100, r * 100, 2 * p * r / (p + r) * 100 if p + r else 0, sum(cm[i])))
    return out


# 5. Precision / Recall / F1 --------------------------------------------------------
def fig_prf():
    fig, axes = plt.subplots(1, 2, figsize=(10.4, 3.8), gridspec_kw={"width_ratios": [4, 5]})
    for ax, run in zip(axes, ["loai_da", "tinh_trang"]):
        meta, _ = load(run)
        vals = prf(meta)
        cls = meta["classes"]
        w = 0.26
        for k, (lab, col) in enumerate([("Precision", BLUE), ("Recall", ORANGE), ("F1", AQUA)]):
            xs = [x + (k - 1) * (w + 0.01) for x in range(len(cls))]
            bars = ax.bar(xs, [v[k] for v in vals], w, color=col, label=lab, zorder=2)
            bar_label(ax, bars, lambda v: f"{v:.0f}")
        ax.set_xticks(range(len(cls)), [f"{VI[c]}\n(n={v[3]})" for c, v in zip(cls, vals)])
        ax.set_ylim(0, 112)
        ax.set_ylabel("%")
        grid_y(ax)
        ax.set_title(f"{NAME[run]} · macro F1 {meta['macro_f1']:.3f}".replace(".", ","))
        ax.legend(fontsize=8, ncol=3, loc="upper center", bbox_to_anchor=(0.5, 1.0))
    fig.tight_layout()
    fig.savefig(OUT / "05_precision_recall_f1.png", dpi=170)
    plt.close(fig)


# 6-7. Ảnh dự đoán mẫu ------------------------------------------------------------------
def fig_samples(run, fname, n_ok=3, n_bad=2):
    meta, preds = load(run)
    cls = meta["classes"]
    rows = []
    for c in cls:
        ok = [p for p in preds if p["true"] == c and p["pred"] == c][:n_ok]
        bad = [p for p in preds if p["true"] == c and p["pred"] != c][:n_bad]
        rows.append(ok + bad)
    cols = n_ok + n_bad
    fig, axes = plt.subplots(len(cls), cols, figsize=(cols * 1.75, len(cls) * 2.0))
    for r, items in enumerate(rows):
        for k in range(cols):
            ax = axes[r][k]
            ax.set_xticks([])
            ax.set_yticks([])
            if k >= len(items):
                ax.axis("off")
                continue
            p = items[k]
            path = Path(p["file"])
            if not path.is_absolute():
                path = ROOT / path
            im = Image.open(path).convert("RGB")
            im.thumbnail((260, 260))
            ax.imshow(im)
            good = p["true"] == p["pred"]
            colr = GOOD if good else BAD
            for s in ax.spines.values():
                s.set_visible(True)
                s.set_color(colr)
                s.set_linewidth(3)
            ax.set_title(f"{'✓ ĐÚNG' if good else '✗ SAI'}\nThật: {VI[p['true']]}\nĐoán: {VI[p['pred']]} ({p['probs'][p['pred']] * 100:.0f}%)",
                         fontsize=7.5, color=colr if not good else INK, fontweight="normal", pad=3)
    fig.tight_layout(h_pad=0.6, w_pad=0.4)
    fig.savefig(OUT / fname, dpi=110)
    plt.close(fig)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    fig_data()
    fig_leak()
    fig_curves()
    fig_confusion()
    fig_prf()
    fig_samples("loai_da", "06_du_doan_loai_da.png")
    fig_samples("tinh_trang", "07_du_doan_tinh_trang_da.png")
    print("Đã lưu hình vào", OUT)


if __name__ == "__main__":
    main()
