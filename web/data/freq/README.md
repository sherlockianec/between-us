# Частотные словари для определения языка

- `en, de, it, es, fr, pt, tr` (по 6000 слов) и `kk` (4000) — первые слова списков
  [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (Hermit Dave, MIT, см. `LICENSE`),
  построенных по субтитрам OpenSubtitles 2018. Оставлены только слова из букв своего алфавита, без чисел и повторов.
- `uz.txt` — частые слова узбекских чатов, составлен вручную в латинице с oʻ/gʻ; кириллица и все
  варианты написания («yoq», «кураман», «yaxşi») получаются автоматически (`web/src/01-intl.js`, `02-lang.js`).
- `ru-latn.txt` — русский латиницей («privet», «spasibo», «ya tebya lyublyu»), составлен вручную.

`web/build.py` встраивает файлы в `between-us.html` как `__FREQ__ = {код: "слово\nслово…"}`.
