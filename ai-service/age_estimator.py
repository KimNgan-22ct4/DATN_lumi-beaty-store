"""
Ước lượng tuổi nhìn từ ảnh khuôn mặt bằng CLIP (zero-shot), không cần train.

    from age_estimator import AgeEstimator
    AgeEstimator().estimate(face_img)  -> {"age": 23.4, "low": 20, "high": 27}

So khuôn mặt với các câu "a photo of the face of a N year old person" (N = 13..75), lấy kỳ vọng theo xác suất.
"""

import open_clip
import torch

AGES = list(range(13, 76))


class AgeEstimator:
    def __init__(self, device=None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.model, _, self.preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="openai")
        self.model.to(self.device).eval()
        tok = open_clip.get_tokenizer("ViT-B-32")
        texts = [f"a photo of the face of a {a} year old person" for a in AGES]
        with torch.no_grad():
            t = self.model.encode_text(tok(texts).to(self.device))
            self.text = t / t.norm(dim=-1, keepdim=True)

    @torch.no_grad()
    def estimate(self, face):
        x = self.preprocess(face.convert("RGB")).unsqueeze(0).to(self.device)
        f = self.model.encode_image(x)
        f = f / f.norm(dim=-1, keepdim=True)
        p = (100.0 * f @ self.text.T).softmax(-1)[0].cpu()
        ages = torch.tensor(AGES, dtype=torch.float32)
        mean = float((p * ages).sum())
        cdf = torch.cumsum(p, 0)
        low = AGES[int((cdf >= 0.25).nonzero()[0])]
        high = AGES[int((cdf >= 0.75).nonzero()[0])]
        return {"age": round(mean, 1), "low": low, "high": high}
