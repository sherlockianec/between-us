"""Тесты Python-версии: python3 -m unittest discover tests"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))
import tg_recap  # noqa: E402

# те же примеры, что в tests/core.test.js — классификаторы должны совпадать
CASES = {
    "я тебя люблю": "love", "Люблю тебя!": "love", "люблю тебя очень": "love", "обожаю тебя": "love",
    "Я не люблю это": "negated", "я тебя не люблю": "negated", "Люблю пиццу": "other",
    "люблю гулять по вечерам": "other", "люблю ли я тебя": "ambiguous", "кажется, я тебя люблю": "ambiguous",
    "ты меня любишь?": None, "i love you": "love", "i don't love you": "negated", "I love pizza": None,
}


class LoveTest(unittest.TestCase):
    def test_cases(self):
        for text, kind in CASES.items():
            with self.subTest(text=text):
                self.assertEqual(tg_recap.classify_love(text)["kind"], kind)


class MultilangTest(unittest.TestCase):
    """CLI и веб-версия должны отвечать одинаково: tests/python_parity.json пишет python/export_rules.js."""

    def test_rules_loaded(self):
        self.assertIsNotNone(tg_recap.RULES, "нет python/intl_rules.json — запустите node python/export_rules.js")

    def test_parity_with_web(self):
        cases = json.loads((Path(__file__).resolve().parent / "python_parity.json").read_text(encoding="utf-8"))
        self.assertGreater(len(cases), 50)
        for c in cases:
            t = c["text"]
            with self.subTest(text=t):
                toks = [tg_recap.squeeze(x) for x in tg_recap.tokens(t)]
                self.assertEqual(toks, c["toks"])
                lv = tg_recap.classify_love(t)
                got = {k: lv[k] for k in ("kind", "occ", "amb", "neg", "other")}
                got["langs"] = dict(sorted(lv["langs"].items())) if lv["langs"] else None
                self.assertEqual(got, c["love"])
                self.assertEqual([next((k for k, rx in tg_recap.CUTE_RE.items() if rx.match(w)), None) for w in toks], c["cute"])
                self.assertEqual([k for k, rx in tg_recap.CUTE_PHRASE_RE if rx.search(" ".join(toks))], c["phrases"])
                self.assertEqual([k for k, rx in tg_recap.RITUALS_RE.items() if rx.search(tg_recap.norm(t))], c["rituals"])
                self.assertEqual([w for w in toks if tg_recap.LAUGH_TOKEN_RE.match(w)], c["laugh"])
                lg, lgs = tg_recap.detect_lang(toks)
                self.assertEqual({"lang": lg, "langs": list(lgs)}, c["lang"])

    def test_mixed_chat(self):
        texts = [("A", "men seni juda sevaman"), ("B", "ich liebe dich, jonim"), ("A", "i love you"), ("B", "ti amo"),
                 ("A", "raxmat, xozir kelaman"), ("B", "vieleicht morgen"), ("A", "я тебя люблю"), ("B", "gullar malikasi")] * 30
        chat = {"messages": [{"id": i + 1, "type": "message", "date": f"2026-03-{1 + i // 48:02d}T{8 + i % 48 // 4:02d}:{i % 4 * 10:02d}:00",
                              "from": f, "from_id": "u" + f, "text": t} for i, (f, t) in enumerate(texts)]}
        msgs, names = tg_recap.parse_messages(chat, 5, {})
        cap = []
        orig = tg_recap.print_summary
        tg_recap.print_summary = cap.append
        try:
            import tempfile
            with tempfile.TemporaryDirectory() as d:
                tg_recap.main([self._write(d, chat), "--all", "-o", str(Path(d) / "out.html")])
        finally:
            tg_recap.print_summary = orig
        S = cap[0]
        love = S["lang"]["love"]
        for l in ("uz", "de", "en", "it", "ru"):
            self.assertGreater(love[l], 0, l)
        self.assertTrue(S["lang"]["multi"])
        G = S["grammar"]
        self.assertGreater(G["uA"]["intl_errors"], 0, "raxmat/xozir")
        self.assertGreater(G["uB"]["intl_errors"], 0, "vieleicht")
        self.assertGreater(S["cute_by"]["uB"]["gullar malikasi"], 0)

    @staticmethod
    def _write(d, chat):
        p = Path(d) / "result.json"
        p.write_text(json.dumps(chat, ensure_ascii=False), encoding="utf-8")
        return str(p)


class TimezoneTest(unittest.TestCase):
    def test_unixtime(self):
        chat = {"messages": [{"id": 1, "type": "message", "date": "2026-03-01T23:30:00",
                              "date_unixtime": "1772407800", "from": "А", "from_id": "u1", "text": "ночь"}]}
        a, _ = tg_recap.parse_messages(chat, 0, {})
        b, _ = tg_recap.parse_messages(chat, 0, {}, "Europe/Moscow")
        self.assertEqual((b[0].day - a[0].day).days, 1)


if __name__ == "__main__":
    unittest.main()
