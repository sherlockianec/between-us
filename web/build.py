#!/usr/bin/env python3
"""Собирает web/* в один файл between-us.html: шрифты, стили, словари и код вшиты, интернет не нужен.

    python3 web/build.py
"""
import base64
import json
from pathlib import Path

WEB = Path(__file__).resolve().parent
OUT = WEB.parent / "between-us.html"

CYR = "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"
LAT = ("U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,"
       "U+20AC,U+2122,U+2190-2199,U+2212,U+2215,U+FEFF,U+FFFD")
# Расширенная кириллица (узбекские ғ қ ҳ, казахские ә ң ө ү ұ һ) и расширенная латиница (ş ğ İ — турецкий и новый узбекский алфавит).
# В Unbounded, JetBrains Mono и Playfair Display ғ қ ҳ нет — для них в CSS запасным шрифтом указан Inter Tight.
CYREXT = "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F"
LATEXT = ("U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,"
          "U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF")
# семейство, файл, начертание, диапазон весов, unicode-range
FONTS = [
    ("Inter Tight", "inter-cyr.woff2", "normal", "400 900", CYR),
    ("Inter Tight", "inter-lat.woff2", "normal", "400 900", LAT),
    ("Unbounded", "unbounded-cyr.woff2", "normal", "400 900", CYR),
    ("Unbounded", "unbounded-lat.woff2", "normal", "400 900", LAT),
    ("Playfair Display", "playfair-cyr.woff2", "normal", "400 900", CYR),
    ("Playfair Display", "playfair-lat.woff2", "normal", "400 900", LAT),
    ("Playfair Display", "playfair-cyr-it.woff2", "italic", "400 900", CYR),
    ("Playfair Display", "playfair-lat-it.woff2", "italic", "400 900", LAT),
    ("JetBrains Mono", "jbmono-cyr.woff2", "normal", "400 800", CYR),
    ("JetBrains Mono", "jbmono-lat.woff2", "normal", "400 800", LAT),
    ("Inter Tight", "inter-cyrext.woff2", "normal", "400 900", CYREXT),
    ("Inter Tight", "inter-latext.woff2", "normal", "400 900", LATEXT),
    ("Unbounded", "unbounded-latext.woff2", "normal", "400 900", LATEXT),
    ("Playfair Display", "playfair-latext.woff2", "normal", "400 900", LATEXT),
    ("Playfair Display", "playfair-latext-it.woff2", "italic", "400 900", LATEXT),
    ("JetBrains Mono", "jbmono-latext.woff2", "normal", "400 800", LATEXT),
]


def font_face(family, file, style, weight, urange):
    b64 = base64.b64encode((WEB / "fonts" / file).read_bytes()).decode()
    return (f"@font-face{{font-family:'{family}';font-style:{style};font-weight:{weight};font-display:block;"
            f"src:url(data:font/woff2;base64,{b64}) format('woff2');unicode-range:{urange}}}")


def read(p):
    return (WEB / p).read_text(encoding="utf-8")


def main():
    src = sorted((WEB / "src").glob("[0-9][0-9]-*.js"))
    report = WEB / "src" / "24-report.js"
    app = "\n;\n".join(f"// ── {p.name} ──\n" + p.read_text(encoding="utf-8") for p in src if p != report)
    words = [w.strip() for w in read("data/ru_freq.txt").splitlines() if w.strip()]
    # Частотные списки других языков (для определения языка и «языка пары»): {код: "слово\nслово…"}
    freq = {p.stem: "\n".join(w.strip() for w in p.read_text(encoding="utf-8").splitlines() if w.strip())
            for p in sorted((WEB / "data" / "freq").glob("*.txt"))}
    parts = {
        "FONT_CSS": "".join(font_face(*f) for f in FONTS),
        "CSS": read("style.css"),
        "FRAME_CSS": read("css/frames.css"),
        "APP_CSS": read("css/app.css"),
        "VENDOR": read("vendor/html-to-image.js"),
        "REPORT": report.read_text(encoding="utf-8"),
        "RU_FREQ": json.dumps("\n".join(words), ensure_ascii=False),
        "FREQ": json.dumps(freq, ensure_ascii=False),
        "APP": app,
    }
    html = read("template.html")
    for key, value in parts.items():
        assert "</script" not in value.lower() or key.endswith("CSS"), key
        assert "{{" + key + "}}" in html, key
        html = html.replace("{{" + key + "}}", value)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT} — {OUT.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
