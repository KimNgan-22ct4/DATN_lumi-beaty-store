"""
Xuất reports/index.html thành PDF A4: reports/Bao_cao_huan_luyen_model.pdf

    .venv/Scripts/python make_pdf.py

Tạo reports/print.html (bản in: hình/bảng vừa khổ A4, lệnh tự xuống dòng, vẽ sơ đồ mermaid) rồi in bằng Chrome.
"""

import subprocess
from pathlib import Path

REPORTS = Path(__file__).parent / "reports" / "bao_cao_cu"
CHROME = r"C:/Program Files/Google/Chrome/Application/chrome.exe"

PRINT_CSS = """
<style>
/* Bản in PDF A4: không cắt hình/bảng, lệnh tự xuống dòng, luôn nền sáng */
@page { size: A4; margin: 14mm 12mm 14mm 12mm; }
html, body { background: #ffffff !important; }
.page { max-width: none !important; padding-inline: 0 !important; padding-block: 0 !important; gap: 26px !important; }
.plate { overflow: visible !important; padding: 6px !important; }
.plate img { min-width: 0 !important; width: 100% !important; }
.table-wrap { overflow: visible !important; }
table { font-size: 8.5pt !important; }
th, td { white-space: normal !important; padding: 5px 7px !important; }
pre.cmd { white-space: pre-wrap !important; word-break: break-all; font-size: 7.5pt !important; overflow: visible !important; }
pre.mermaid { overflow: visible !important; background: #fff !important; }
pre.mermaid svg { max-width: 100% !important; height: auto; }
figure, .table-wrap, .stat, .callout, pre.cmd { break-inside: avoid; }
h1, h2, .sec-head { break-after: avoid; }
.two { grid-template-columns: 1fr !important; }
.stats { grid-template-columns: repeat(2, 1fr) !important; }
body { font-size: 10.5pt !important; }
</style>
<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>mermaid.initialize({ startOnLoad: true, theme: "neutral", flowchart: { useMaxWidth: true } });</script>
"""


def main():
    src = (REPORTS / "index.html").read_text(encoding="utf-8")
    i = src.index("</style>") + len("</style>")
    html = ('<!doctype html>\n<html lang="vi" data-theme="light"><head><meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            + src[:i] + PRINT_CSS + "</head><body>\n" + src[i:] + "\n</body></html>\n")
    (REPORTS / "print.html").write_text(html, encoding="utf-8")
    out = REPORTS / "Bao_cao_huan_luyen_model.pdf"
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--virtual-time-budget=15000", "--run-all-compositor-stages-before-draw",
                    f"--print-to-pdf={out}", (REPORTS / "print.html").resolve().as_uri()],
                   check=True, capture_output=True)
    print(f"Đã xuất {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
