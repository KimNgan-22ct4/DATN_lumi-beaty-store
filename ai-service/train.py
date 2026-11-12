"""
Train model phân loại loại da (combination / dry / normal / oily)
trên dataset Roboflow "Skin Type.v1i.multiclass".

Ví dụ:
    # train nhanh trên tập mẫu nhỏ
    .venv/Scripts/python train.py --data "C:/Users/LAPTOP MSI/Downloads/Skin Type.v1i.multiclass" --per-class 60 --epochs 6
    # train đầy đủ (GPU)
    .venv/Scripts/python train.py --data "..." --per-class 0 --arch convnext_tiny --epochs 25 --face-crop

Kết quả lưu vào --out (mặc định ai-service/models/):
    skin_type.pt        trọng số model
    skin_type.json      nhãn + thông số tiền xử lý + kết quả đánh giá
"""

import argparse
import csv
import json
import re
import random
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch import nn
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

CLASSES = ["combination", "dry", "normal", "oily"]
MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]
AMP = True  # tắt bằng --no-amp: GTX 1650 tính float16 có lúc ra NaN

ARCHS = {
    "mobilenet_v3_small": (models.mobilenet_v3_small, models.MobileNet_V3_Small_Weights.IMAGENET1K_V1),
    "efficientnet_b0": (models.efficientnet_b0, models.EfficientNet_B0_Weights.IMAGENET1K_V1),
    "efficientnet_v2_s": (models.efficientnet_v2_s, models.EfficientNet_V2_S_Weights.IMAGENET1K_V1),
    "convnext_tiny": (models.convnext_tiny, models.ConvNeXt_Tiny_Weights.IMAGENET1K_V1),
    "resnet50": (models.resnet50, models.ResNet50_Weights.IMAGENET1K_V2),
}


def read_split(split_dir: Path):
    """Đọc _classes.csv (one-hot) -> list[(path, class_index)]."""
    rows = []
    with open(split_dir / "_classes.csv", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        # Header của Roboflow có thể có khoảng trắng: " combination"
        reader.fieldnames = [h.strip() for h in reader.fieldnames]
        for r in reader:
            labels = [int(r[c]) for c in CLASSES]
            if sum(labels) != 1:
                continue  # bỏ ảnh không có nhãn hoặc nhiều nhãn
            rows.append((split_dir / r["filename"], labels.index(1)))
    return rows


def sample_per_class(rows, per_class: int, seed: int):
    """per_class <= 0 -> lấy toàn bộ."""
    if per_class <= 0:
        return list(rows)
    rng = random.Random(seed)
    picked = []
    for ci in range(len(CLASSES)):
        items = [r for r in rows if r[1] == ci]
        rng.shuffle(items)
        picked.extend(items[:per_class])
    rng.shuffle(picked)
    return picked


def source_name(path: Path) -> str:
    """Tên ảnh gốc: 'oily_abc-Copy_jpg.rf.<hash>.jpg' -> 'oily_abc_jpg'."""
    return re.sub(r"(-Copy(\s*\(\d+\))?)+", "", path.name.split(".rf.")[0])


def group_split(data: Path, seed: int, val_frac=0.15, test_frac=0.15):
    """Roboflow export để các bản augment của CÙNG ảnh gốc rơi vào cả train/valid/test
    (~86% ảnh test có bản sao trong train) -> gộp lại và chia theo ảnh gốc."""
    rows = read_split(data / "train") + read_split(data / "valid") + read_split(data / "test")
    groups: dict[str, list] = {}
    for r in rows:
        groups.setdefault(source_name(r[0]), []).append(r)
    rng = random.Random(seed)
    splits = {"train": [], "valid": [], "test": []}
    # Chia theo từng lớp (nhãn đa số của nhóm) để giữ tỉ lệ lớp
    for ci in range(len(CLASSES)):
        keys = sorted(k for k, g in groups.items() if max(set(l for _, l in g), key=[l for _, l in g].count) == ci)
        rng.shuffle(keys)
        n_test = round(len(keys) * test_frac)
        n_val = round(len(keys) * val_frac)
        for i, k in enumerate(keys):
            name = "test" if i < n_test else "valid" if i < n_test + n_val else "train"
            splits[name].extend(groups[k])
    # Đánh giá: mỗi ảnh gốc chỉ giữ 1 bản để không đếm trùng
    for name in ("valid", "test"):
        seen, uniq = set(), []
        for r in splits[name]:
            if source_name(r[0]) not in seen:
                seen.add(source_name(r[0]))
                uniq.append(r)
        splits[name] = uniq
    return splits


def ahash(img: Image.Image) -> bytes:
    a = np.asarray(img.convert("L").resize((16, 16)), dtype=np.float32)
    return (a > a.mean()).tobytes()


def read_folder(split_dir: Path):
    """Dataset dạng thư mục: <split>/<loại da>/<ảnh> -> list[(path, class_index)]."""
    rows = []
    for ci, c in enumerate(CLASSES):
        for p in sorted((split_dir / c).iterdir()):
            if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
                rows.append((p, ci))
    return rows


def load_images(rows, face_crop: bool, max_side: int = 320):
    """Đọc sẵn toàn bộ ảnh vào RAM (thu nhỏ cạnh dài về max_side), cắt mặt nếu bật."""
    if face_crop:
        from faces import crop_face
    out, found = [], 0
    for path, label in rows:
        img = Image.open(path).convert("RGB")
        if face_crop:
            img, ok = crop_face(img)
            found += ok
        img.thumbnail((max_side, max_side))
        out.append((img, label))
    return out, found


class SkinDataset(Dataset):
    def __init__(self, items, tf):
        self.items = items
        self.tf = tf

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        img, label = self.items[i]
        return self.tf(img), label


def build_model(arch: str = "mobilenet_v3_small", pretrained: bool = True):
    fn, weights = ARCHS[arch]
    model = fn(weights=weights if pretrained else None)
    n = len(CLASSES)
    if arch.startswith("mobilenet"):
        model.classifier[3] = nn.Linear(model.classifier[3].in_features, n)
    elif arch.startswith("efficientnet"):
        model.classifier[1] = nn.Linear(model.classifier[1].in_features, n)
    elif arch.startswith("convnext"):
        model.classifier[2] = nn.Linear(model.classifier[2].in_features, n)
    elif arch.startswith("resnet"):
        model.fc = nn.Linear(model.fc.in_features, n)
    return model


def predict_logits(model, x, tta: bool):
    logits = model(x).float().softmax(1)
    if tta:  # trung bình với ảnh lật ngang
        logits = (logits + model(torch.flip(x, dims=[3])).float().softmax(1)) / 2
    return logits


def evaluate(model, loader, device, tta=False):
    model.eval()
    confusion = [[0] * len(CLASSES) for _ in CLASSES]
    with torch.no_grad(), torch.autocast(device_type=device, enabled=AMP and device == "cuda"):
        for x, y in loader:
            pred = predict_logits(model, x.to(device), tta).argmax(1).cpu()
            for t, p in zip(y.tolist(), pred.tolist()):
                confusion[t][p] += 1
    correct = sum(confusion[i][i] for i in range(len(CLASSES)))
    total = sum(map(sum, confusion))
    return correct / max(total, 1), confusion


def predict_probs(model, loader, device):
    """Xác suất từng lớp cho mọi ảnh (theo thứ tự loader, có TTA)."""
    model.eval()
    out = []
    with torch.no_grad(), torch.autocast(device_type=device, enabled=AMP and device == "cuda"):
        for x, _ in loader:
            out.extend(predict_logits(model, x.to(device), tta=True).cpu().tolist())
    return out


def macro_f1(confusion):
    f1s = []
    for i in range(len(confusion)):
        tp = confusion[i][i]
        fp = sum(confusion[r][i] for r in range(len(confusion))) - tp
        fn = sum(confusion[i]) - tp
        f1s.append(0 if tp == 0 else 2 * tp / (2 * tp + fp + fn))
    return sum(f1s) / len(f1s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="Thư mục dataset (chứa train/valid/test)")
    ap.add_argument("--arch", default="mobilenet_v3_small", choices=list(ARCHS))
    ap.add_argument("--per-class", type=int, default=60, help="Số ảnh train mỗi lớp (0 = toàn bộ)")
    ap.add_argument("--eval-per-class", type=int, default=0, help="Số ảnh valid/test mỗi lớp (0 = toàn bộ)")
    ap.add_argument("--epochs", type=int, default=6)
    ap.add_argument("--batch", type=int, default=32)
    ap.add_argument("--lr", type=float, default=3e-4)
    ap.add_argument("--img-size", type=int, default=224)
    ap.add_argument("--face-crop", action="store_true", help="Cắt vùng mặt trước khi train")
    ap.add_argument("--format", default="roboflow", choices=["roboflow", "folder"],
                    help="roboflow: _classes.csv one-hot; folder: <split>/<loại da>/<ảnh> (chia sẵn)")
    ap.add_argument("--roboflow-split", action="store_true",
                    help="Dùng chia train/valid/test gốc của Roboflow (bị rò rỉ, chỉ để so sánh)")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--out", default=str(Path(__file__).parent / "models"))
    ap.add_argument("--phone-aug", action="store_true",
                    help="Tăng cường dữ liệu mô phỏng ảnh selfie điện thoại (màu, mờ, độ phân giải thấp)")
    ap.add_argument("--classes", default=None,
                    help="Danh sách lớp cách nhau bởi dấu phẩy (mặc định: 4 loại da). "
                         "Ví dụ tình trạng da: acne,dark_spots,normal,redness,wrinkles")
    ap.add_argument("--no-amp", action="store_true", help="Train bằng float32 (chậm hơn, tránh NaN trên GTX 1650)")
    args = ap.parse_args()
    global AMP
    AMP = not args.no_amp
    if args.classes:
        CLASSES[:] = args.classes.split(",")  # sửa tại chỗ để mọi hàm dùng chung danh sách mới

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    data = Path(args.data)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    t0 = time.time()
    if args.format == "folder":
        split_rows = {s: read_folder(data / s) for s in ("train", "valid", "test")}
    elif args.roboflow_split:
        split_rows = {s: read_split(data / s) for s in ("train", "valid", "test")}
    else:
        split_rows = group_split(data, args.seed)
    train_rows = sample_per_class(split_rows["train"], args.per_class, args.seed)
    valid_rows = sample_per_class(split_rows["valid"], args.eval_per_class, args.seed)
    test_rows = sample_per_class(split_rows["test"], args.eval_per_class, args.seed)

    # Loại ảnh test gần trùng với ảnh train để đo độ chính xác trung thực
    train_hashes = {ahash(Image.open(p)) for p, _ in split_rows["train"]}
    clean_test_rows = [r for r in test_rows if ahash(Image.open(r[0])) not in train_hashes]

    train_items, f_tr = load_images(train_rows, args.face_crop)
    valid_items, _ = load_images(valid_rows, args.face_crop)
    test_items, _ = load_images(clean_test_rows, args.face_crop)
    print(f"Thiết bị: {device} | arch={args.arch} | face_crop={args.face_crop} | "
          f"split={'thư mục' if args.format == 'folder' else 'roboflow' if args.roboflow_split else 'theo ảnh gốc'}")
    print(f"Mẫu: train={len(train_items)} valid={len(valid_items)} "
          f"test={len(test_items)} (đã loại {len(test_rows) - len(clean_test_rows)} ảnh trùng train)")
    if args.face_crop:
        print(f"Tìm thấy mặt: {f_tr}/{len(train_items)} ảnh train ({time.time() - t0:.0f}s)")

    s = args.img_size
    phone_aug = [
        # Mô phỏng ảnh selfie điện thoại: ánh sáng / cân bằng trắng lệch, mờ nhẹ, ảnh nhỏ bị phóng to
        transforms.ColorJitter(0.3, 0.25, 0.2, 0.04),
        transforms.RandomApply([transforms.GaussianBlur(5, sigma=(0.2, 1.6))], p=0.35),
        transforms.RandomApply([transforms.Resize(s // 2), transforms.Resize(s)], p=0.25),
        transforms.RandomAdjustSharpness(1.8, p=0.2),
    ] if args.phone_aug else [transforms.ColorJitter(0.15, 0.15, 0.1, 0.02)]
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(s, scale=(0.7, 1.0), ratio=(0.85, 1.15)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(10),
        *phone_aug,
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
        transforms.RandomErasing(p=0.2, scale=(0.02, 0.1)),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((s, s)),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ])

    nw = 0  # Windows: dữ liệu đã nằm trong RAM, không cần worker
    train_dl = DataLoader(SkinDataset(train_items, train_tf), batch_size=args.batch, shuffle=True, num_workers=nw, drop_last=True)
    valid_dl = DataLoader(SkinDataset(valid_items, eval_tf), batch_size=args.batch, num_workers=nw)
    test_dl = DataLoader(SkinDataset(test_items, eval_tf), batch_size=args.batch, num_workers=nw)
    # Độ chính xác trên tập train (không augment) để vẽ đường cong học
    train_eval_dl = DataLoader(SkinDataset(train_items, eval_tf), batch_size=args.batch, num_workers=nw)

    # Lớp combination ít ảnh hơn hẳn -> đánh trọng số loss
    counts = np.bincount([l for _, l in train_items], minlength=len(CLASSES))
    class_w = torch.tensor(counts.sum() / (len(CLASSES) * np.maximum(counts, 1)), dtype=torch.float32).to(device)

    model = build_model(args.arch).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.05)
    steps = args.epochs * len(train_dl)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, max_lr=args.lr, total_steps=steps, pct_start=0.1)
    loss_fn = nn.CrossEntropyLoss(weight=class_w, label_smoothing=0.1)
    scaler = torch.amp.GradScaler(enabled=AMP and device == "cuda")

    best_acc, best_state, best_epoch = -1.0, None, 0
    history = []
    for epoch in range(1, args.epochs + 1):
        model.train()
        t0, running, n = time.time(), 0.0, 0
        for x, y in train_dl:
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device, enabled=AMP and device == "cuda"):
                loss = loss_fn(model(x), y)
            if not torch.isfinite(loss):
                nan_params = sum(torch.isnan(p).any().item() for p in model.parameters())
                raise SystemExit(f"Loss hỏng ở epoch {epoch}, sau {n} ảnh: loss={loss.item()} | "
                                 f"ảnh vào NaN={torch.isnan(x).any().item()} min={x.min().item():.3f} max={x.max().item():.3f} | "
                                 f"tham số NaN={nan_params} | lr={scheduler.get_last_lr()[0]:.2e}")
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            scheduler.step()
            running += loss.item() * len(y)
            n += len(y)
        val_acc, _ = evaluate(model, valid_dl, device, tta=True)
        train_acc, _ = evaluate(model, train_eval_dl, device)
        history.append({"epoch": epoch, "loss": round(running / n, 4),
                        "train_acc": round(train_acc, 4), "val_acc": round(val_acc, 4)})
        print(f"Epoch {epoch}/{args.epochs}  loss={running / n:.4f}  val_acc={val_acc:.2%}  ({time.time() - t0:.1f}s)", flush=True)
        if val_acc > best_acc:
            best_acc, best_epoch = val_acc, epoch
            best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

    model.load_state_dict(best_state)
    test_acc, confusion = evaluate(model, test_dl, device, tta=True)
    f1 = macro_f1(confusion)
    print(f"\nBest epoch={best_epoch} val_acc={best_acc:.2%}  test_acc={test_acc:.2%}  macro_f1={f1:.3f}")
    print("Confusion matrix (hàng = thật, cột = dự đoán):", CLASSES)
    for name, row in zip(CLASSES, confusion):
        print(f"  {name:<12} {row}")

    torch.save(best_state, out / "skin_type.pt")
    probs = predict_probs(model, test_dl, device)
    preds = [{"file": str(p), "true": CLASSES[l], "pred": CLASSES[max(range(len(CLASSES)), key=lambda i: pr[i])],
              "probs": {c: round(v, 4) for c, v in zip(CLASSES, pr)}}
             for (p, l), pr in zip(clean_test_rows, probs)]
    (out / "test_predictions.json").write_text(json.dumps(preds, indent=1, ensure_ascii=False), encoding="utf-8")
    meta = {
        "classes": CLASSES,
        "arch": args.arch,
        "img_size": s,
        "mean": MEAN,
        "std": STD,
        "face_crop": args.face_crop,
        "phone_aug": args.phone_aug,
        "split": "folder" if args.format == "folder" else "roboflow" if args.roboflow_split else "group_by_source",
        "dataset": str(data),
        "tta": True,
        "train_images": len(train_items),
        "test_images": len(test_items),
        "epochs": args.epochs,
        "best_epoch": best_epoch,
        "val_acc": round(best_acc, 4),
        "test_acc": round(test_acc, 4),
        "macro_f1": round(f1, 4),
        "confusion": confusion,
        "history": history,
        "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    (out / "skin_type.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nĐã lưu model vào {out}")


if __name__ == "__main__":
    main()
