"""
Đo độ chính xác ĐOÁN TUỔI của Gemini trên ảnh người Việt có tuổi thật, đúng quy trình của web:
cắt mặt bằng YuNet (faces.crop_face) -> JPEG cạnh dài 768 -> câu lệnh giống estimateApparentAge, temperature 0.

    .venv/Scripts/python eval_age.py --models gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-2.5-flash-lite
Kết quả: reports/age_eval.json (tuổi thật, tuổi Gemini đoán từng ảnh, từng model)
"""

import argparse
import base64
import html
import io
import json
import re
import threading
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

from PIL import Image

from faces import crop_face

ROOT = Path(__file__).parent
PROMPT = 'Estimate the age in years of the person in this photo. Answer JSON {"age": number}.'


def read_ages(xlsx: Path):
    z = zipfile.ZipFile(xlsx)
    ss = []
    if "xl/sharedStrings.xml" in z.namelist():
        ss = ["".join(re.findall(r"<t[^>]*>([^<]*)</t>", s))
              for s in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode("utf-8"), flags=re.S)]
    out = {}
    for r in re.findall(r"<row[^>]*>(.*?)</row>", z.read("xl/worksheets/sheet1.xml").decode("utf-8"), flags=re.S)[1:]:
        cells = {}
        for ref, attrs, body in re.findall(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)', r, flags=re.S):
            v = re.search(r"<v>(.*?)</v>", body or "")
            inline = re.search(r"<is>(.*?)</is>", body or "", flags=re.S)
            val = ss[int(v.group(1))] if v and 't="s"' in attrs else (
                "".join(re.findall(r"<t[^>]*>([^<]*)</t>", inline.group(1))) if inline else (v.group(1) if v else ""))
            cells[ref] = html.unescape(val)
        if cells.get("B") and re.fullmatch(r"\d+(\.\d+)?", cells.get("C", "")):
            out[cells["B"].split(".")[0]] = float(cells["C"])
    return out


def api_key():
    for f in (ROOT.parent / "backend" / ".env", ROOT.parent / ".env"):
        if f.exists():
            m = re.search(r"^GEMINI_API_KEY=(.+)$", f.read_text(encoding="utf-8"), flags=re.M)
            if m:
                return m.group(1).strip().strip('"')
    raise SystemExit("Không tìm thấy GEMINI_API_KEY")


def ask(model, b64, key, tries=6):
    body = json.dumps({"contents": [{"parts": [{"text": PROMPT}, {"inline_data": {"mime_type": "image/jpeg", "data": b64}}]}],
                       "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}).encode()
    for i in range(tries):
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                     data=body, headers={"x-goog-api-key": key, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                d = json.loads(r.read())
            age = float(json.loads(d["candidates"][0]["content"]["parts"][0]["text"])["age"])
            return age, d.get("modelVersion")
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "ignore")
            if e.code == 429 and "PerDay" in msg:  # hết hạn mức ngày của gói miễn phí: thử lại vô ích
                return None, "PER_DAY"
            if e.code in (429, 500, 503):
                time.sleep(8 * (i + 1)); continue
            return None, f"HTTP {e.code}"
        except Exception as e:  # noqa: BLE001
            time.sleep(4 * (i + 1)); last = str(e)
    return None, "lỗi sau nhiều lần thử"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default="gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-2.5-flash-lite")
    ap.add_argument("--vn-dir", default=r"E:\TTTN\dulieu")
    ap.add_argument("--labels", default=r"E:\TTTN\Nhan_anh_da_nguoi_Viet.xlsx")
    ap.add_argument("--gap", type=float, default=4.5, help="giây giữa 2 lần gọi cùng model (hạn mức gói miễn phí)")
    ap.add_argument("--out", default=str(ROOT / "reports" / "age_eval.json"))
    args = ap.parse_args()
    key = api_key()
    ages = read_ages(Path(args.labels))
    items = []
    for stem, age in sorted(ages.items()):
        files = sorted(Path(args.vn_dir).glob(stem + ".*"))
        if not files:
            continue
        face, found = crop_face(Image.open(files[0]).convert("RGB"))
        face.thumbnail((768, 768))
        buf = io.BytesIO(); face.save(buf, "JPEG", quality=88)
        items.append({"stem": stem, "true_age": age, "face_found": bool(found), "b64": base64.b64encode(buf.getvalue()).decode()})
    print(f"{len(items)} ảnh có tuổi thật, tìm thấy mặt {sum(i['face_found'] for i in items)}", flush=True)

    models = [m.strip() for m in args.models.split(",") if m.strip()]
    # Lưu sau từng ảnh để chạy lại thì đi tiếp, không mất kết quả (gói miễn phí có hạn mức theo ngày)
    cache_path = Path(args.out).with_name("age_eval_cache.json")
    cache = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    lock = threading.Lock()
    results = {m: {s: tuple(v) for s, v in cache.get(m, {}).items()} for m in models}

    def worker(m):
        for k, it in enumerate(items):
            if it["stem"] in results[m] and results[m][it["stem"]][0] is not None:
                continue
            t0 = time.time()
            res = ask(m, it["b64"], key)
            if res[1] == "PER_DAY":
                print(f"  {m}: hết hạn mức ngày sau {k}/{len(items)} ảnh, dừng model này", flush=True)
                return
            with lock:
                results[m][it["stem"]] = res
                cache.setdefault(m, {})[it["stem"]] = list(res)
                cache_path.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            if (k + 1) % 20 == 0:
                print(f"  {m}: {k + 1}/{len(items)}", flush=True)
            time.sleep(max(0, args.gap - (time.time() - t0)))

    threads = [threading.Thread(target=worker, args=(m,)) for m in models]
    [t.start() for t in threads]
    [t.join() for t in threads]

    out = {"_note": "Tuổi Gemini đoán trên vùng mặt cắt bằng YuNet, câu lệnh và temperature giống web (estimateApparentAge).",
           "measured_at": time.strftime("%Y-%m-%d %H:%M"),
           "items": [{"stem": it["stem"], "true_age": it["true_age"], "face_found": it["face_found"],
                      **{m: results[m].get(it["stem"], (None, None))[0] for m in models},
                      **{m + "_version": results[m].get(it["stem"], (None, None))[1] for m in models}} for it in items]}
    Path(args.out).write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    for m in models:
        pairs = [(i["true_age"], i[m]) for i in out["items"] if i[m] is not None]
        if not pairs:
            print(f"{m}: chưa có kết quả"); continue
        err = [p - t for t, p in pairs]
        young = [p - t for t, p in pairs if t <= 25]
        print(f"{m}: {len(pairs)}/{len(items)} ảnh | sai TB {sum(map(abs, err)) / len(err):.2f} năm | lệch TB {sum(err) / len(err):+.2f}"
              f" | người ≤25 tuổi ({len(young)}): lệch TB {sum(young) / max(len(young), 1):+.2f}", flush=True)
    print("Đã lưu", args.out)


if __name__ == "__main__":
    main()
