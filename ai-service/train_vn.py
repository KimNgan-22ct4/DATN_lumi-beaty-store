"""
Train model LOẠI DA theo công thức v3: dữ liệu cũ + ảnh người Việt + đầu ra mức dầu 0–4.
Dùng để so sánh kiến trúc công bằng (ConvNeXt-Tiny / EfficientNet-B0 cùng một script, cùng cấu hình).

    .venv/Scripts/python train_vn.py --arch efficientnet_b0 --init runs/v2_effb0/skin_type.pt --out runs/vn_effb0
    .venv/Scripts/python train_vn.py --arch convnext_tiny --init models/_backup_truoc_v3/skin_type.pt --out runs/vn_convnext

Các bước:
  1. Kiểm tra chéo 5 phần trên ảnh người Việt, chia THEO NGƯỜI (2 cặp ảnh trùng người luôn cùng phần):
     mỗi phần train trên 1.600 ảnh cũ + 4/5 ảnh người Việt, chấm trên 1/5 còn lại (model chưa thấy ảnh đó).
  2. Train model cuối trên 1.600 ảnh cũ + toàn bộ 141 ảnh người Việt, chấm trên tập test cũ (200 ảnh).
Nhãn người Việt: 8 loại chi tiết -> 4 nhóm + mức dầu (0 khô · 1 HH thiên khô · 2 thường · 2,5 thường thiên dầu nhẹ
· 3 HH thiên dầu · 4 dầu). Mức dầu chỉ học từ ảnh người Việt (ảnh cũ chỉ có 4 nhóm).
Mọi ảnh đều cắt mặt bằng YuNet giống service web (face_crop = True). GTX 1650: float32, batch 12.
"""

import argparse
import html
import json
import random
import re
import time
import zipfile
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms

import train as T

ROOT = Path(__file__).parent
CLASSES = ["combination", "dry", "normal", "oily"]
FINE = {  # nhãn chi tiết -> (nhóm, mức dầu)
    "Da khô": ("dry", 0.0), "Da khô nhạy cảm": ("dry", 0.0),
    "Da hỗn hợp thiên khô": ("combination", 1.0),
    "Da thường": ("normal", 2.0), "Da thường đến hỗn hợp thiên dầu nhẹ": ("normal", 2.5),
    "Da hỗn hợp thiên dầu": ("combination", 3.0),
    "Da dầu": ("oily", 4.0), "Da dầu nhạy cảm": ("oily", 4.0),
}
SAME_PERSON = {"P046": "P106", "P123": "P137"}  # ảnh trùng người (xem ghi chú trong file nhãn)


def read_vn_labels(xlsx: Path):
    """Đọc cột Ảnh + Loại da của file nhãn (không cần openpyxl)."""
    z = zipfile.ZipFile(xlsx)
    ss = []
    if "xl/sharedStrings.xml" in z.namelist():
        ss = ["".join(re.findall(r"<t[^>]*>([^<]*)</t>", s))
              for s in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode("utf-8"), flags=re.S)]
    sheet = z.read("xl/worksheets/sheet1.xml").decode("utf-8")
    out = []
    for r in re.findall(r"<row[^>]*>(.*?)</row>", sheet, flags=re.S)[1:]:
        cells = {}
        for ref, attrs, body in re.findall(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)', r, flags=re.S):
            v = re.search(r"<v>(.*?)</v>", body or "")
            inline = re.search(r"<is>(.*?)</is>", body or "", flags=re.S)  # chữ lưu ngay trong ô (inlineStr)
            if v and 't="s"' in attrs:
                val = ss[int(v.group(1))]
            elif inline:
                val = "".join(re.findall(r"<t[^>]*>([^<]*)</t>", inline.group(1)))
            else:
                val = v.group(1) if v else ""
            cells[ref] = html.unescape(val)
        if cells.get("B") and cells.get("C") in FINE:
            out.append((cells["B"].split(".")[0], cells["C"]))
    return out


class VNDataset(Dataset):
    def __init__(self, items, tf):
        self.items, self.tf = items, tf  # (ảnh, lớp, mức dầu hoặc nan)

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        img, y, oil = self.items[i]
        return self.tf(img), y, torch.tensor(oil, dtype=torch.float32)


def forward_feats(model, arch, x):
    """(đặc trưng trước lớp cuối, logits) — để đầu ra mức dầu dùng chung đặc trưng với đầu ra loại da."""
    if arch.startswith("convnext"):
        f = model.classifier[:2](model.avgpool(model.features(x)))
        return f, model.classifier[2](f)
    if arch.startswith("efficientnet"):
        f = torch.flatten(model.avgpool(model.features(x)), 1)
        return f, model.classifier(f)
    raise ValueError(arch)


def feat_dim(model, arch):
    return model.classifier[2].in_features if arch.startswith("convnext") else model.classifier[1].in_features


def macro_f1(conf):
    return T.macro_f1(conf)


@torch.no_grad()
def predict(model, oil_head, arch, items, tf, device, bs):
    model.eval(); oil_head.eval()
    dl = DataLoader(VNDataset(items, tf), batch_size=bs)
    P, O = [], []
    for x, _, _ in dl:
        x = x.to(device)
        f1, l1 = forward_feats(model, arch, x)
        f2, l2 = forward_feats(model, arch, torch.flip(x, dims=[3]))
        P.append(((l1.softmax(1) + l2.softmax(1)) / 2).cpu())
        O.append(((oil_head(f1) + oil_head(f2)).squeeze(1) / 2 * 4).clamp(0, 4).cpu())
    return torch.cat(P), torch.cat(O)


def score(probs, oils, items):
    y = [it[1] for it in items]
    pred = probs.argmax(1).tolist()
    conf = [[0] * 4 for _ in range(4)]
    for t, p in zip(y, pred):
        conf[t][p] += 1
    acc = sum(conf[i][i] for i in range(4)) / max(len(y), 1)
    true_oil = np.array([it[2] for it in items], dtype=float)
    mask = ~np.isnan(true_oil)
    mae = float(np.abs(oils.numpy()[mask] - true_oil[mask]).mean()) if mask.any() else None
    return {"acc": round(acc, 4), "macro_f1": round(macro_f1(conf), 4), "oil_mae": None if mae is None else round(mae, 3),
            "confusion": conf, "n": len(y)}


def train_one(args, old_items, vn_items, device, log):
    torch.manual_seed(args.seed); random.seed(args.seed); np.random.seed(args.seed)
    model = T.build_model(args.arch, pretrained=False)
    model.load_state_dict(torch.load(ROOT / args.init, map_location="cpu"))
    model.to(device)
    oil_head = nn.Linear(feat_dim(model, args.arch), 1).to(device)

    items = old_items + vn_items * args.vn_repeat  # ảnh người Việt ít -> lặp lại để model chú ý
    counts = np.bincount([it[1] for it in items], minlength=4)
    class_w = torch.tensor(counts.sum() / (4 * np.maximum(counts, 1)), dtype=torch.float32, device=device)
    dl = DataLoader(VNDataset(items, TRAIN_TF), batch_size=args.batch, shuffle=True, drop_last=True)
    params = list(model.parameters()) + list(oil_head.parameters())
    opt = torch.optim.AdamW(params, lr=args.lr, weight_decay=0.05)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=args.epochs * len(dl), pct_start=0.1)
    ce = nn.CrossEntropyLoss(weight=class_w, label_smoothing=0.1)
    for ep in range(1, args.epochs + 1):
        model.train(); oil_head.train()
        t0, run, n = time.time(), 0.0, 0
        for x, y, oil in dl:
            x, y, oil = x.to(device), y.to(device), oil.to(device)
            f, logits = forward_feats(model, args.arch, x)
            loss = ce(logits, y)
            m = ~torch.isnan(oil)
            if m.any():
                loss = loss + args.oil_weight * nn.functional.mse_loss(oil_head(f[m]).squeeze(1), oil[m] / 4)
            if not torch.isfinite(loss):
                raise SystemExit(f"Loss hỏng ở epoch {ep}: {loss.item()}")
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step(); sched.step()
            run += loss.item() * len(y); n += len(y)
        log(f"    epoch {ep}/{args.epochs} loss={run / n:.4f} ({time.time() - t0:.0f}s)")
    return model, oil_head


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--arch", required=True, choices=["convnext_tiny", "efficientnet_b0"])
    ap.add_argument("--init", required=True, help="trọng số v2 của đúng kiến trúc (train trên 1.600 ảnh cũ)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--old-data", default=r"C:\Users\LAPTOP MSI\Downloads\archive\dataset_skintype_vit_final_crop")
    ap.add_argument("--vn-dir", default=r"E:\TTTN\dulieu")
    ap.add_argument("--vn-labels", default=str(ROOT / "data" / "nhan_anh_viet" / "Nhan_tinh_trang_da.xlsx"))
    ap.add_argument("--epochs", type=int, default=6)
    ap.add_argument("--lr", type=float, default=5e-5)
    ap.add_argument("--batch", type=int, default=12)
    ap.add_argument("--vn-repeat", type=int, default=3)
    ap.add_argument("--oil-weight", type=float, default=1.0)
    ap.add_argument("--folds", type=int, default=5)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--smoke", action="store_true", help="chạy thử nhanh: ít ảnh, 1 epoch, 1 phần")
    args = ap.parse_args()
    out = ROOT / args.out
    out.mkdir(parents=True, exist_ok=True)
    logf = open(out / "log.txt", "w", encoding="utf-8")

    def log(s):
        print(s, flush=True); logf.write(s + "\n"); logf.flush()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    T.CLASSES[:] = CLASSES
    global TRAIN_TF, EVAL_TF
    TRAIN_TF = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.7, 1.0), ratio=(0.85, 1.15)), transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(10), transforms.ColorJitter(0.15, 0.15, 0.1, 0.02), transforms.ToTensor(),
        transforms.Normalize(T.MEAN, T.STD), transforms.RandomErasing(p=0.2, scale=(0.02, 0.1)),
    ])
    EVAL_TF = transforms.Compose([transforms.Resize((224, 224)), transforms.ToTensor(), transforms.Normalize(T.MEAN, T.STD)])

    t0 = time.time()
    old = Path(args.old_data)
    split = {s: T.read_folder(old / s) for s in ("train", "valid", "test")}
    if args.smoke:
        split = {s: T.sample_per_class(r, 15, args.seed) for s, r in split.items()}
    loaded = {s: T.load_images(r, face_crop=True)[0] for s, r in split.items()}
    old_train = [(img, y, float("nan")) for img, y in loaded["train"]]
    old_valid = [(img, y, float("nan")) for img, y in loaded["valid"]]
    old_test = [(img, y, float("nan")) for img, y in loaded["test"]]
    train_hashes = {T.ahash(Image.open(p)) for p, _ in split["train"]}
    clean_idx = [i for i, (p, _) in enumerate(split["test"]) if T.ahash(Image.open(p)) not in train_hashes]

    vn = []
    for stem, fine in read_vn_labels(Path(args.vn_labels)):
        files = sorted(Path(args.vn_dir).glob(stem + ".*"))
        if not files:
            log(f"  thiếu ảnh {stem}"); continue
        img, _ = T.load_images([(files[0], 0)], face_crop=True)[0][0]
        cls, oil = FINE[fine]
        vn.append({"stem": stem, "person": SAME_PERSON.get(stem, stem), "item": (img, CLASSES.index(cls), oil), "fine": fine})
    if args.smoke:
        vn = vn[:30]
    log(f"Thiết bị {device} | arch={args.arch} | ảnh cũ train/valid/test = {len(old_train)}/{len(old_valid)}/{len(old_test)} "
        f"(test sạch {len(clean_idx)}) | ảnh người Việt = {len(vn)} | đọc ảnh {time.time() - t0:.0f}s")

    # ── 1. Kiểm tra chéo 5 phần theo người ─────────────────────────
    persons = sorted({v["person"] for v in vn})
    rng = random.Random(args.seed); rng.shuffle(persons)
    fold_of = {p: i % args.folds for i, p in enumerate(persons)}
    cv_probs = torch.zeros(len(vn), 4); cv_oil = torch.zeros(len(vn))
    folds = range(1 if args.smoke else args.folds)
    for k in folds:
        tr = [v["item"] for v in vn if fold_of[v["person"]] != k]
        te_idx = [i for i, v in enumerate(vn) if fold_of[v["person"]] == k]
        log(f"  Phần {k + 1}/{args.folds}: train {len(old_train)} cũ + {len(tr)} người Việt, chấm {len(te_idx)} ảnh")
        model, oil_head = train_one(args, old_train, tr, device, log)
        p, o = predict(model, oil_head, args.arch, [vn[i]["item"] for i in te_idx], EVAL_TF, device, args.batch)
        cv_probs[te_idx], cv_oil[te_idx] = p, o
        del model, oil_head; torch.cuda.empty_cache()
    used = [i for i, v in enumerate(vn) if fold_of[v["person"]] in folds]
    cv = score(cv_probs[used], cv_oil[used], [vn[i]["item"] for i in used])
    log(f"  => Người Việt (kiểm tra chéo): acc={cv['acc']:.1%} macro_f1={cv['macro_f1']:.3f} sai số mức dầu={cv['oil_mae']}")

    # ── 2. Model cuối: cũ + toàn bộ người Việt ──────────────────────
    log("  Model cuối: train trên ảnh cũ + toàn bộ ảnh người Việt")
    model, oil_head = train_one(args, old_train, [v["item"] for v in vn], device, log)
    pv, _ = predict(model, oil_head, args.arch, old_valid, EVAL_TF, device, args.batch)
    pt, _ = predict(model, oil_head, args.arch, old_test, EVAL_TF, device, args.batch)
    val = score(pv, torch.zeros(len(old_valid)), old_valid)
    test = score(pt, torch.zeros(len(old_test)), old_test)
    test_clean = score(pt[clean_idx], torch.zeros(len(clean_idx)), [old_test[i] for i in clean_idx])
    log(f"  => Test cũ: acc={test['acc']:.1%} (sạch {test_clean['acc']:.1%}) macro_f1={test['macro_f1']:.3f} | valid={val['acc']:.1%}")

    torch.save({k: v.cpu() for k, v in model.state_dict().items()}, out / "skin_type.pt")
    torch.save({k: v.cpu() for k, v in oil_head.state_dict().items()}, out / "skin_type_oil.pt")
    meta = {
        "classes": CLASSES, "arch": args.arch, "img_size": 224, "mean": T.MEAN, "std": T.STD, "face_crop": True,
        "split": "folder", "tta": True, "oil_head": "skin_type_oil.pt",
        "oil_scale": {"0": "Da khô / khô nhạy cảm", "1": "Hỗn hợp thiên khô", "2": "Da thường",
                      "2.5": "Thường đến hỗn hợp thiên dầu nhẹ", "3": "Hỗn hợp thiên dầu", "4": "Da dầu / dầu nhạy cảm"},
        "version": "v3-recipe", "recipe": "train_vn.py", "finetuned_from": args.init,
        "dataset": f"{len(old_train)} ảnh train cũ + {len(vn)} ảnh người Việt",
        "hyper": {"epochs": args.epochs, "lr": args.lr, "batch": args.batch, "vn_repeat": args.vn_repeat,
                  "oil_weight": args.oil_weight, "seed": args.seed, "amp": False},
        "test_images": test["n"], "test_acc": test["acc"], "macro_f1": test["macro_f1"], "confusion": test["confusion"],
        "test_clean_images": test_clean["n"], "test_clean_acc": test_clean["acc"], "test_clean_macro_f1": test_clean["macro_f1"],
        "val_acc": val["acc"],
        "vn_cv_acc": cv["acc"], "vn_cv_macro_f1": cv["macro_f1"], "vn_cv_oil_mae": cv["oil_mae"], "vn_cv_confusion": cv["confusion"],
        "vn_cv_n": cv["n"], "smoke": args.smoke,
        "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"), "minutes": round((time.time() - t0) / 60, 1),
    }
    (out / "skin_type.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    log(f"Đã lưu {out} ({meta['minutes']} phút)")


if __name__ == "__main__":
    main()
