"""
Phân loại vùng cơ thể trong ảnh da bằng CLIP (zero-shot) để chỉ giữ ảnh liên quan đến MẶT.

    from body_filter import BodyPartFilter
    f = BodyPartFilter()
    f.score([pil_img, ...])  -> [{"face": 0.91, "best": "face", "probs": {...}}, ...]
"""

import open_clip
import torch

# Mỗi vùng có vài câu mô tả; xác suất của vùng = tổng xác suất các câu
PROMPTS = {
    "face": [
        "a close-up photo of the skin on a person's face",
        "a photo of a person's face",
        "a close-up photo of a cheek",
        "a close-up photo of a forehead",
        "a close-up photo of a nose and cheeks",
        "a close-up photo of the chin and jaw",
    ],
    "body": [
        "a close-up photo of the skin on a person's back",
        "a photo of a person's arm",
        "a photo of a hand",
        "a photo of fingers",
        "a photo of a leg",
        "a photo of a foot",
        "a photo of a chest",
        "a photo of a neck and shoulders",
        "a photo of a belly",
    ],
    "other": [
        "a photo of an animal",
        "a photo of an object",
        "a diagram or illustration",
        "a photo with mostly text",
    ],
}


class BodyPartFilter:
    def __init__(self, device=None):
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.model, _, self.preprocess = open_clip.create_model_and_transforms("ViT-B-32", pretrained="openai")
        self.model.to(self.device).eval()
        tok = open_clip.get_tokenizer("ViT-B-32")
        self.labels, texts = [], []
        for region, prompts in PROMPTS.items():
            for p in prompts:
                self.labels.append(region)
                texts.append(p)
        with torch.no_grad():
            t = self.model.encode_text(tok(texts).to(self.device))
            self.text = t / t.norm(dim=-1, keepdim=True)

    @torch.no_grad()
    def score(self, images):
        x = torch.stack([self.preprocess(im.convert("RGB")) for im in images]).to(self.device)
        f = self.model.encode_image(x)
        f = f / f.norm(dim=-1, keepdim=True)
        probs = (100.0 * f @ self.text.T).softmax(-1).cpu()
        out = []
        for row in probs:
            agg = {r: 0.0 for r in PROMPTS}
            for lab, p in zip(self.labels, row.tolist()):
                agg[lab] += p
            out.append({"face": round(agg["face"], 4), "best": max(agg, key=agg.get),
                        "probs": {k: round(v, 4) for k, v in agg.items()}})
        return out
