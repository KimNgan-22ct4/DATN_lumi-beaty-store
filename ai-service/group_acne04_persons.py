"""
Gom ảnh ACNE04 theo từng người để chia train/test không bị rò rỉ (ACNE04 không có sẵn mã người).

    .venv/Scripts/python group_acne04_persons.py

Nối thẳng 2 ảnh giống nhau rồi gộp dây chuyền không dùng được: thử nhiều ngưỡng SFace/CLIP/pHash đều có
hơn 75% ảnh dồn vào 1 nhóm, vì mặt nghiêng chụp chung phòng giống nhau nối thành chuỗi dài.
Nên gom bằng average linkage trên độ giống = max(SFace/ngưỡng SFace, CLIP/ngưỡng CLIP): cả nhóm phải giống
nhau trung bình. Cặp giống nhau còn sót giữa các nhóm được xử lý ở bước sau: prepare_conditions_v3.py
loại mọi ảnh holdout còn giống ảnh train/valid (hàm similar_to).
Kết quả: data/external/acne04/persons.json, ảnh ghép kiểm tra: reports/bao_cao_cu/acne04_person_groups.jpg
"""

import json
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import cv2
import imagehash
import numpy as np
import open_clip
import torch
from PIL import Image, ImageOps
from scipy.cluster.hierarchy import fcluster, linkage
from scipy.spatial.distance import squareform

ROOT = Path(__file__).parent
A = ROOT / "data/external/acne04"
IMG_DIR = A / "Classification/Classification/JPEGImages"
YUNET = ROOT / "models/face_detection_yunet_2023mar.onnx"
SFACE = ROOT / "data/external/face_recognition_sface_2021dec.onnx"
SFACE_URL = ("https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/"
             "face_recognition_sface_2021dec.onnx")
CACHE = A / "person_features.npz"

# Chọn theo bảng in ra và kiểm tra bằng mắt: nhóm lớn nhất không được chiếm quá ~5% dữ liệu
SFACE_THR = 0.45
CLIP_THR = 0.92
device = "cuda" if torch.cuda.is_available() else "cpu"

if not SFACE.exists():
    urllib.request.urlretrieve(SFACE_URL, SFACE)

files = sorted(IMG_DIR.glob("*.jpg"))


def face_feature(detector, recognizer, bgr):
    """Tìm mặt ở vài cỡ ảnh (YuNet với mặt nghiêng ổn định hơn khi ảnh nhỏ)."""
    for side in (640, 960, 1280):
        scale = side / max(bgr.shape[:2])
        small = cv2.resize(bgr, None, fx=scale, fy=scale)
        detector.setInputSize((small.shape[1], small.shape[0]))
        _, faces = detector.detect(small)
        if faces is not None and len(faces):
            face = max(faces, key=lambda r: r[2] * r[3])
            return recognizer.feature(recognizer.alignCrop(small, face))[0]
    return None


if CACHE.exists():
    z = np.load(CACHE)
    clip_f, sface_f, has_face, ph = z["clip"], z["sface"], z["has_face"], z["ph"]
else:
    detector = cv2.FaceDetectorYN.create(str(YUNET), "", (320, 320), 0.5)
    recognizer = cv2.FaceRecognizerSF.create(str(SFACE), "")
    model, _, preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="openai")
    model.to(device).eval()
    clip_list, sface_list, has_face, ph = [], [], [], []
    for i, p in enumerate(files):
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        im.thumbnail((1280, 1280))
        with torch.no_grad():
            f = model.encode_image(preprocess(im).unsqueeze(0).to(device))
        clip_list.append((f / f.norm(dim=-1, keepdim=True)).cpu().numpy()[0])
        ph.append(imagehash.phash(im).hash.flatten().astype(np.int8))
        feat = face_feature(detector, recognizer, cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR))
        has_face.append(feat is not None)
        sface_list.append(feat if feat is not None else np.zeros(128, dtype=np.float32))
        if (i + 1) % 300 == 0:
            print(f"{i + 1}/{len(files)}", flush=True)
    clip_f, sface_f, has_face, ph = map(np.array, (clip_list, sface_list, has_face, ph))
    np.savez(CACHE, clip=clip_f, sface=sface_f, has_face=has_face, ph=ph)

n = len(files)
print("ảnh:", n, "| thấy mặt để nhận diện:", int(has_face.sum()), flush=True)
s_norm = sface_f / np.maximum(np.linalg.norm(sface_f, axis=1, keepdims=True), 1e-6)
both = np.outer(has_face, has_face).astype(bool)
S = np.where(both, s_norm @ s_norm.T, 0.0)
C = clip_f @ clip_f.T


def components(sface_thr, clip_thr):
    """Nhãn nhóm của từng ảnh; cắt cây tại độ giống trung bình >= 1 (tức đạt ngưỡng)."""
    sim = np.maximum(S / sface_thr, C / clip_thr)
    dist = np.clip(2 - sim, 0, None)
    np.fill_diagonal(dist, 0)
    tree = linkage(squareform((dist + dist.T) / 2, checks=False), method="average")
    return fcluster(tree, t=1.0, criterion="distance")


for st, ct in [(0.35, 0.90), (0.4, 0.90), (0.4, 0.92), (0.45, 0.90), (0.45, 0.92), (0.5, 0.92), (0.5, 0.94)]:
    sizes = sorted(Counter(components(st, ct).tolist()).values(), reverse=True)
    print(f"SFace>={st} CLIP>={ct}: {len(sizes)} nhóm | lớn nhất {sizes[:6]} | nhóm 1 ảnh: {sizes.count(1)}", flush=True)

groups = components(SFACE_THR, CLIP_THR)
members = defaultdict(list)
for f, g in zip(files, groups):
    members[int(g)].append(f.name)
ordered = sorted(members.values(), key=len, reverse=True)
persons = {name: idx for idx, group in enumerate(ordered) for name in group}
(A / "persons.json").write_text(json.dumps(persons, indent=0), encoding="utf-8")
print("Đã lưu:", len(ordered), "nhóm | lớn nhất:", [len(g) for g in ordered[:8]])

pick = ordered[:5] + ordered[len(ordered) // 8:len(ordered) // 8 + 5] + ordered[len(ordered) // 3:len(ordered) // 3 + 3]
W = Image.new("RGB", (10 * 130, len(pick) * 130), "white")
for r, group in enumerate(pick):
    for c, name in enumerate(group[:10]):
        im = ImageOps.exif_transpose(Image.open(IMG_DIR / name)).convert("RGB")
        im.thumbnail((125, 125))
        W.paste(im, (c * 130, r * 130))
W.save(ROOT / "reports/bao_cao_cu/acne04_person_groups.jpg", quality=80)
