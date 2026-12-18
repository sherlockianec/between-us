#!/usr/bin/env python3
"""
Итоги года по переписке из Telegram.

Берёт JSON-экспорт чата из Telegram Desktop (result.json) и строит
самодостаточный HTML-дашборд: кто писал больше, кто первым, час-пик,
признания в любви, милые слова, смех, вопросы, топ слов без слов-паразитов,
фразочки, медиа, грамотность, милота, рекорды и статистика по каждому дню.

Репосты (пересланные сообщения) исключаются из всей статистики текста,
но их количество показывается отдельно.

Только стандартная библиотека Python 3.8+.

Пример:
    python3 tg_recap.py ~/Downloads/Telegram\\ Desktop/ChatExport_2026-12-17/result.json \\
        --year 2026 --name "Alena=алёна" --name "Evgeny=женя" -o itogi.html --csv days.csv
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import re
import statistics
import unicodedata
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

# ───────────────────────────── словари ─────────────────────────────

MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль",
          "август", "сентябрь", "октябрь", "ноябрь", "декабрь"]
MON = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
MON_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля",
           "августа", "сентября", "октября", "ноября", "декабря"]
WEEKDAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"]
WEEKDAYS_FULL = ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"]

STOPWORDS = set("""
я ты он она оно мы вы они меня тебя его ее нас вас их мне тебе ему ей нам вам им мной тобой ею нами вами ими
мой моя мое мои моего моей моему моим моих моими твой твоя твое твои твоего твоей твоему твоим твоих твоими
свой своя свое свои своего своей своему своим своих наш наша наше наши нашего нашей нашему нашим наших
ваш ваша ваше ваши вашего вашей вашим ваших
этот эта это эти этого этой этому этим этих этом тот та то те того той тому тем тех том
такой такая такое такие таким так тут там здесь где когда как что чтобы чем кто кого кому ком чего чему
зачем почему потому поэтому который которая которое которые которого которой которых куда откуда сюда туда
и а но или да нет не ни же ли бы уже еще все всего всех всем весь вся всю всё всегда очень тоже также только
даже вот ну в во на с со к ко по о об обо от до из за для без у при про под над перед через между после около
был была было были быть буду будет будем будешь будете будут есть сейчас потом тогда теперь
можно надо нужно нужен нужна хочу хочешь хочет хотела хотел могу может можешь могла мог
сам сама сами само себя себе собой какой какая какие какое каким какую каждый если раз два
ага угу ок окей ой ой-ой ну-ну да-да ли либо нибудь то-то вроде более менее много мало чуть
где-то кто-то что-то как-то какой-то какая-то какие-то когда-то чем-то чего-то
сегодня завтра вчера еще ещё уж ведь разве лишь хоть пусть пока сразу снова опять тоже
the a an and or but i you he she it we they me my your yours to of in on at for with is are was were be been
this that these those not no yes ok so just do does did don't im i'm it's its have has had will would can
""".split())

# Слова-паразиты и «пустые» слова: считаются отдельно, из топа слов исключаются.
FILLERS = [
    "ну", "типа", "типо", "короче", "кароче", "короч", "как бы", "какбы", "вообще", "ваще", "в общем", "вообщем",
    "блин", "просто", "вот", "значит", "собственно", "это самое", "так сказать", "реально", "прям", "прямо",
    "кстати", "походу", "чисто", "в принципе", "впринципе", "капец", "жесть", "ладно", "лан", "норм", "мб",
    "на самом деле", "по сути", "буквально", "слушай", "понимаешь", "как его", "короче говоря", "по факту",
    "в целом", "кароч", "получается", "так-то", "такое", "конкретно", "щас",
]

# Милые слова: подпись → регулярка по слову (ё уже заменена на е)
CUTE_WORDS = {
    "котик": r"кот(ик|ичек|ичка|ен(ок|очек)|я|ёнок|ька|ейка)\w*|кошеч\w*|кис(а|онька|уля|ка|ик|онок)\w*|киса|кисуль\w*",
    "зайка": r"зай(ка|чик|чонок|ч|ка|ушка|ец|ченок|ки)\w*|зая|заюш\w*|заинь\w*",
    "солнышко": r"солны\w+|солнц\w*",
    "малыш": r"малыш\w*|малышк\w*",
    "любимый": r"любим(ый|ая|ое|ка|ки|ую|ого|ой|ому|ым|чик|ушка|еньк)\w*|любимк\w*",
    "родной": r"родн(ой|ая|ую|ого|ульк|енький|енькая|уля|уль)\w*",
    "милый": r"мил(ый|ая|ашка|аш|ую|ого|енький|енькая|ота|ахи|ах|оты|отa)\w*|милашк\w*",
    "пупсик": r"пупс\w*|пусик\w*|пусь\w*|пуся",
    "рыбка": r"рыбк\w*|рыбонь\w*",
    "сладкий": r"сладк(ий|ая|ое|ую|ого)\w*|сладень\w*|сладус\w*",
    "лапочка": r"лап(очк|ул|уль|усик|онька|ушк)\w*|лапа",
    "красотка": r"красотк\w*|красавиц\w*|красавчик\w*|красоточк\w*",
    "принцесса": r"принцесс\w*|принцесск\w*|королев(а|ишна)\w*",
    "медвежонок": r"медвеж\w*|мишк\w*|мишутк\w*",
    "булочка": r"булоч\w*|пирожоч\w*|пирожок\w*|печеньк\w*|пончик\w*|плюшк\w*|бусин\w*|бусинк\w*",
    "сокровище": r"сокровищ\w*|счастье|счастьице|чудо|чудик|чудес\w*",
    "детка": r"детк\w*|baby|babe|бейб\w*|бэйби",
    "мур": r"мур+|мурр\w*|муррр\w*|мяу\w*",
    "honey": r"honey|sweetie|cutie|darling|sweetheart|love",
}
CUTE_RE = {k: re.compile(r"^(?:" + v + r")$") for k, v in CUTE_WORDS.items()}

# Признания: «люблю/обожаю» рядом с «тебя», без отрицания перед глаголом. Та же логика, что в between-us.html.
LOVE_VERBS = {"люблю", "обожаю"}
LOVE_OBJECTS = {"тебя", "тя"}
LOVE_FREE_WORDS = set("""я тоже и тебя тя очень сильно так безумно больше всех на свете всего сердца
  жизни очень-очень оч да ну а еще сильнее бесконечно до луны обратно навсегда всегда тож тожи ты знаешь
  же вот как мой моя солнце зай котик малыш люблю обожаю""".split())
NEGATIONS = {"не", "нет", "никогда", "ни"}
LOVE_OTHER_OBJECT = set("""его ее их маму папу родителей брата сестру кота собаку это эту этот эти
  такое такие так как что чтоб чтобы тот ту то те твою твоего твой твои себя всех вас""".split())
LOVE_PHRASE_RE = re.compile(r"(?<![а-яa-z])(влюбл[её]н[а-я]* в тебя|влюбилась в тебя|влюбился в тебя|без ума от тебя)(?![а-яa-z])")
LOVE_EN_RE = re.compile(r"(?<![a-z'])(?:i\s+)?(?:(don'?t|do not|never)\s+)?(?:love|luv)\s+(?:you|u|ya)(?![a-z])|(?<![a-z])(ily|ilu|ilysm)(?![a-z])", re.I)
SENT_SPLIT_RE = re.compile(r"(?<=[.!?;\n…])")
SQUEEZE_RE = re.compile(r"([а-яa-z])\1{2,}")


def classify_love(text: str) -> dict:
    """kind: love — признание, ambiguous — неоднозначно, negated — «не люблю», other — «люблю пиццу», None — нет."""
    low = norm(text)
    love = amb = neg = other = 0
    for sent in SENT_SPLIT_RE.split(low):
        sent = URL_RE.sub(" ", sent)
        if not sent.strip():
            continue
        q = "?" in sent
        tk = [SQUEEZE_RE.sub(r"\1", w) for w in tokens(sent)]
        for m in LOVE_EN_RE.finditer(sent):
            if m.group(1):
                neg += 1
            else:
                love += 1
        if LOVE_PHRASE_RE.search(sent):
            if re.search(r"(?<![а-яa-z])не (влюбл|без ума)", sent):
                neg += 1
            else:
                love += 1
        for i, w in enumerate(tk):
            if w not in LOVE_VERBS:
                continue
            before = tk[max(0, i - 2):i]
            doubt = q or "ли" in tk or "наверное" in tk or "кажется" in tk
            negated = any(b in NEGATIONS for b in before) or (i >= 3 and tk[i - 3] in NEGATIONS and tk[i - 2] in LOVE_OBJECTS)
            has_obj = any(b in LOVE_OBJECTS for b in tk[max(0, i - 3):i + 4])
            nxt = tk[i + 1] if i + 1 < len(tk) else None
            if "ли" in tk:
                amb += 1
            elif negated:
                neg += 1
            elif has_obj:
                if doubt:
                    amb += 1
                else:
                    love += 1
            elif nxt and (nxt in LOVE_OTHER_OBJECT or nxt not in LOVE_FREE_WORDS):
                other += 1
            elif all(t in LOVE_FREE_WORDS for t in tk):
                if doubt:
                    amb += 1
                else:
                    love += 1
            else:
                amb += 1
    kind = "love" if love else "ambiguous" if amb else "negated" if neg else "other" if other else None
    return {"kind": kind, "occ": love, "amb": amb, "neg": neg, "other": other}


HEARTS = set("❤💕💖💗💓💞💘💝💙💜🧡💛💚🤍🖤🤎♥💌💟😍🥰😘😻💋")
LAUGH_EMOJI = set("😂🤣😹😆😅")
LAUGH_TOKEN_RE = re.compile(
    r"^(?:(?=[ах]*ах)(?=[ах]*ха)[ах]{4,}|(?:х[еэ]){2,}х?|(?:х[иы]){2,}х?|(?:ha|ah){2,}h?|"
    r"(?:he){2,}|лол|lol|lmao|ору|ржу|ржака|ржунимагу|хд|xd|кек|пхах\w*|пхпх\w*|бгг\w*|гыгы\w*)$")
QUESTION_RE = re.compile(r"\?")
URL_RE = re.compile(r"https?://\S+|www\.\S+", re.I)
WORD_RE = re.compile(r"[a-zа-яё]+(?:[-'][a-zа-яё]+)*", re.I)
SMILE_BRACKET_RE = re.compile(r"(?<![(:;=8xх])\){1,}|[:;=]-?\)+|\(:")
SAD_BRACKET_RE = re.compile(r"(?<![):;=8])\({2,}|[:;=]-?\(+")
EMOJI_RE = re.compile(
    "(?:[\U0001F1E6-\U0001F1FF]{2}|"
    "[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50\u2B55\u2763\u2764\u2665\u2639\u263A]"
    "[\uFE0F\U0001F3FB-\U0001F3FF]?(?:\u200D[\U0001F300-\U0001FAFF\u2600-\u27BF\u2640\u2642\u2764][\uFE0F]?)*)")

RITUALS = {
    "доброе утро": r"доброе утро|добрым утром|доброго утра|доброутро|утречк\w*|good morning",
    "спокойной ночи": r"спокойной ночи|споки|споке|сладких снов|спокинок\w*|добрых снов|good night|gn",
    "скучаю": r"скучаю|скучал|скучала|соскучил\w*|скучаешь|miss you",
    "спасибо": r"спасибо|спасиб\w*|спс|благодар\w*|пасиб\w*|thanks?|thx",
    "прости": r"прости|простите|извини\w*|извени\w*|сорри|сори|sorry|виноват\w*",
    "целую": r"целую|цьом\w*|чмок\w*|поцелу\w*|целовать|kiss\w*|чмоки",
    "обнимаю": r"обнимаю|обнимашк\w*|обнима\w*|обнять|обниму|hug\w*",
}
RITUALS_RE = {k: re.compile(r"(?<![а-яёa-z])(?:" + v + r")(?![а-яёa-z])", re.I) for k, v in RITUALS.items()}

# Грамотность (эвристика): частые ошибки и разговорные сокращения
ERROR_WORDS = set("""
извени извените извеняюсь вообщем вобщем вобще незнаю неочень чтоли тоесть всмысле вкурсе какбы типо зделать зделал
зделала зделаю сдесь ложу ложить ложи ихний ихние ихнего ихней координально будующий будующее агенство
расчитывать пожалуста пожалуйсто пожайлуста щастье щастлив щастлива чуствую чуство чувствывать чуствовать
здраствуй здраствуйте учавствовать впринципе вобщемто итак-то какгдато вощем ваабще вапще чесно чесное
жизненый оплочу приезжай-ка ихнюю обезательно обязятельно обязательна врятли вродебы тожы тожэ превет привед
сёдня седня севодня сегоднЯ скока сколко скоко щитаю счетаю шоб што штоб чтож вкратце-то ниразу нисколько-то
""".split())
SLANG_WORDS = set("""
щас ща щя чо че чет чето ваще воще тока токо канеш канешн кароче кароч норм спс пж пжлст плиз мб оч хз пасиб пасиба
прив збс лан ладн нзч нз оке окей ок кек лол рил чел пон спок споки инфа сорян сори пасибки доброй
""".split())
NO_SOFT_SIGN_RE = re.compile(r"^[а-я]{2,}(еш|иш)$")
NO_SOFT_SIGN_OK = {"малыш", "финиш", "фетиш", "кеш", "леш", "шиш", "кишмиш", "миш", "гриш", "тиш", "ниш", "кулиш"}
NO_HYPHEN_RE = re.compile(
    r"(?<![а-яё])(кто|что|как|где|когда|какой|какая|какие|какое|какую|чей|почему|зачем|куда|откуда|сколько|чего|кого)"
    r" (то|нибудь|либо)(?![а-яё])")
COMMA_CONJ_RE = re.compile(r"(?<=[а-яёa-z0-9)])(,?) (чтобы|потому что|который|которая|которое|которые|которого|"
                           r"которой|которых|если|но|когда|хотя|поэтому)(?![а-яё])")

PALETTE_LIGHT = ["#2B3BE6", "#FF4A1C", "#1C8A5A", "#C98A00", "#8A3FD1", "#6B6B6B"]
PALETTE_DARK = ["#7380FF", "#F5653E", "#3DB383", "#D9A52B", "#A979E6", "#9A9A9A"]


# ───────────────────────────── утилиты ─────────────────────────────

def esc(s) -> str:
    return html.escape(str(s), quote=True)


def plural(n: int, forms: tuple[str, str, str]) -> str:
    n = abs(int(n))
    if n % 10 == 1 and n % 100 != 11:
        return forms[0]
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14:
        return forms[1]
    return forms[2]


def fmt(n) -> str:
    if isinstance(n, float):
        if n >= 100:
            return f"{n:,.0f}".replace(",", "\u202f")
        return f"{n:.1f}".replace(".", ",")
    return f"{n:,}".replace(",", "\u202f")


def fmt_dur(seconds: float) -> str:
    seconds = int(round(seconds))
    if seconds < 60:
        return f"{seconds} сек"
    m, s = divmod(seconds, 60)
    if m < 60:
        return f"{m} мин" + (f" {s} сек" if s and m < 10 else "")
    h, m = divmod(m, 60)
    if h < 48:
        return f"{h} ч" + (f" {m} мин" if m else "")
    d, h = divmod(h, 24)
    return f"{d} {plural(d, ('день', 'дня', 'дней'))}" + (f" {h} ч" if h else "")


def fdate(d: date, year=False) -> str:
    return f"{d.day} {MON_GEN[d.month - 1]}" + (f" {d.year}" if year else "")


def norm(s: str) -> str:
    return s.lower().replace("ё", "е")


def tokens(text: str) -> list[str]:
    return [norm(w) for w in WORD_RE.findall(text)]


def flat_text(t) -> str:
    if t is None:
        return ""
    if isinstance(t, str):
        return t
    return "".join(x if isinstance(x, str) else str(x.get("text", "")) for x in t)


def count_links(m: dict) -> int:
    ents = m.get("text_entities")
    if ents is None and isinstance(m.get("text"), list):
        ents = [x for x in m["text"] if isinstance(x, dict)]
    return sum(1 for e in (ents or []) if e.get("type") in ("link", "text_link"))


def emojis(text: str) -> list[str]:
    return [e.replace("\uFE0F", "") for e in EMOJI_RE.findall(text)]


def snippet(s: str, n: int = 160) -> str:
    s = " ".join(s.split())
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"


# ───────────────────────────── многоязычность ─────────────────────────────
# Словари и правила — те же, что в веб-версии: признания на русском, английском, немецком, итальянском,
# испанском, португальском, французском, турецком, узбекском (латиница и кириллица, с ошибками и без
# апострофов), казахском, киргизском и таджикском; ласковые слова и фразы, ритуалы, смех, ошибки, сленг.
# Их переносит из web/src скрипт python/export_rules.js в intl_rules.json; частотные списки для
# определения языка — из web/data. Если файла нет (скопировали только tg_recap.py), работают
# встроенные русские словари выше, а язык сообщений не определяется.

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "web" / "data"


def _load_rules():
    try:
        return json.loads((HERE / "intl_rules.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


RULES = _load_rules()


def _rx(d):
    return re.compile(d["re"], re.I if "i" in d["flags"] else 0) if d else None


SQUEEZE_ANY_RE = re.compile(r"([^\W\d_])\1{2,}")
RU_WORD_RE = re.compile(r"^[а-яё]+(?:-[а-яё]+)*\Z")
APOS_RE = re.compile("[ʻʼ‘’`]")
CUTE_PHRASE_RE: list = []
CUTE_PHRASE_ANY = None
INTL_ERRORS: dict = {}
UZC_ERRORS_KB: set = set()
INTL_SLANG: dict = {}
EN_OF_RE = None
ERROR_CATS: dict = {"орфография": ERROR_WORDS}
INTL_ERR_CAT = "другие языки"
LANG_LIST = ["ru", "ru-latn", "uz-latn", "uz-cyrl", "en", "de", "it", "es", "fr", "pt", "tr", "kk"]
LANG_NAMES: dict = {}
LANG_IN: dict = {}
LOVE_LANG_NAMES: dict = {}


def squeeze(w: str) -> str:
    """«люблююю» → «люблю», «sevamaaan» → «sevaman»: 3+ одинаковые буквы подряд сжимаются до одной."""
    return SQUEEZE_ANY_RE.sub(r"\1", w)


if RULES:
    _R = RULES
    WORD_RE = _rx(_R["word"])
    URL_RE = _rx(_R["url"])
    NL, NR = _R["nl"]["re"], _R["nr"]["re"]
    _NORM_NEED = _rx(_R["norm_need"])

    def norm(s: str) -> str:  # noqa: F811 — нижний регистр, ё → е, любой апостроф → «'»
        s = s.lower()
        if _NORM_NEED.search(s):
            s = APOS_RE.sub("'", unicodedata.normalize("NFC", s).replace("ё", "е"))
        return s

    LAUGH_TOKEN_RE = _rx(_R["laugh_token"])
    CUTE_RE = {k: _rx(v) for k, v in _R["cute_words"]}
    CUTE_PHRASE_RE = [(k, _rx(v)) for k, v in _R["cute_phrases"]]
    CUTE_PHRASE_ANY = re.compile("|".join(v["re"] for _, v in _R["cute_phrases"])) if _R["cute_phrases"] else None
    RITUALS_RE = {k: _rx(v) for k, v in _R["rituals"]}
    STOPWORDS = set(_R["stopwords"])
    FILLERS = list(_R["fillers"])
    SLANG_WORDS = set(_R["slang"])
    ERROR_CATS = {k: set(v) for k, v in _R["errors_ru"].items()}
    ERROR_WORDS = set().union(*ERROR_CATS.values())
    NO_SOFT_SIGN_RE = _rx(_R["no_soft_sign"])
    NO_SOFT_SIGN_OK = set(_R["no_soft_sign_ok"])
    NO_HYPHEN_RE = _rx(_R["no_hyphen"])
    COMMA_CONJ_RE = _rx(_R["comma_conj"])
    INTL_ERRORS = {l: set(d) for l, d in _R["errors_intl"].items()}
    UZC_ERRORS_KB = set(_R["errors_uzc_kb"])
    EN_OF_RE = _rx(_R["en_of"])
    INTL_SLANG = {l: set(v) for l, v in _R["slang_intl"].items()}
    INTL_ERR_CAT = _R["intl_err_cat"]
    _LV = _R["love"]
    HAS_LAT, HAS_CYR = _rx(_R["has_lat"]), _rx(_R["has_cyr"])
    LOVE_INTL = [(x["lang"], _rx(x["re"]), _rx(x["neg"]), 0 if x["neg"] and "g" in x["neg"]["flags"] else 1, x["abc"], _rx(x["gate"]))
                 for x in _LV["intl"]]
    LOVE_EN_RE, LOVE_PHRASE_RE, LOVE_SOLO_RE = _rx(_LV["en"]), _rx(_LV["phrase"]), _rx(_LV["solo"])
    LOVE_ABBR_SOLO, LOVE_ABBR_LANG = set(_LV["abbr_solo"]), dict(_LV["abbr_lang"])
    LOVE_VERBS, LOVE_OBJECTS, LOVE_FREE_WORDS = set(_LV["verbs"]), set(_LV["objects"]), set(_LV["free"])
    NEGATIONS, LOVE_OTHER_OBJECT = set(_LV["negations"]), set(_LV["other_object"])
    _LG = _R["lang"]
    LANG_LIST, LANG_NAMES, LANG_IN, LOVE_LANG_NAMES = _LG["list"], _LG["names"], _LG["names_in"], _LG["love_names"]
    IS_CYR, IS_LAT = _rx(_LG["is_cyr"]), _rx(_LG["is_lat"])
    UZ_SUFFIX_LAT, UZ_SUFFIX_CYR, RU_SUFFIX = _rx(_LG["uz_suffix_lat"]), _rx(_LG["uz_suffix_cyr"]), _rx(_LG["ru_suffix"])
    _NEG_PHRASE_RE = re.compile(r"(?<![а-яa-z])не (влюбл|без ума)")
    _TR_SOLO, _KK_SOLO = re.compile("seviy|sevyor"), re.compile("сүйемін|суйемин")

    def classify_love(text: str) -> dict:  # noqa: F811 — то же, что classifyLove в web/src/04-analytics.js
        """kind: love — признание, ambiguous — неоднозначно, negated — «не люблю», other — «люблю пиццу», None — нет.
        langs: язык → сколько признаний; forms: [(язык, как написано)]."""
        low = norm(text)
        love = amb = neg = other = 0
        langs: dict = {}
        forms: list = []

        def hit(lang, form):
            langs[lang] = langs.get(lang, 0) + 1
            if form:
                forms.append((lang, " ".join(form.split())))

        sq = squeeze(low)
        lat, cyr = bool(HAS_LAT.search(sq)), bool(HAS_CYR.search(sq))
        active = [] if not (lat or cyr) else [
            r for r in LOVE_INTL
            if (lat if r[4] == "lat" else cyr if r[4] == "cyr" else True) and (not r[5] or r[5].search(sq))
            and (r[1].search(sq) or (r[2] and r[2].search(sq)))]
        for sent in SENT_SPLIT_RE.split(sq):
            sent = URL_RE.sub(" ", sent)
            if not sent.strip():
                continue
            q = "?" in sent
            tk = tokens(sent)
            for m in LOVE_EN_RE.finditer(sent):
                if m.group(1):
                    neg += 1
                else:
                    love += 1
                    hit("en", m.group(0))
            pm = LOVE_PHRASE_RE.search(sent)
            if pm:
                if _NEG_PHRASE_RE.search(sent):
                    neg += 1
                else:
                    love += 1
                    hit("ru", pm.group(0))
            love0 = love
            for lang, rx, neg_rx, count, _abc, _gate in active:
                s2 = sent
                if neg_rx:
                    s2, k = neg_rx.subn(" · ", sent, count=count)
                    neg += k
                for m in rx.finditer(s2):
                    if q:
                        amb += 1
                    else:
                        love += 1
                        hit(lang, m.group(0))
            if love == love0 and tk and len(tk) <= 12:
                j = " ".join(tk)
                if LOVE_SOLO_RE.search(j):
                    if q:
                        amb += 1
                    else:
                        love += 1
                        hit("tr" if _TR_SOLO.search(j) else "kk" if _KK_SOLO.search(j) else "uz", j)
                elif len(tk) == 1 and tk[0] in LOVE_ABBR_SOLO:
                    if q:
                        amb += 1
                    else:
                        love += 1
                        hit(LOVE_ABBR_LANG.get(tk[0], "en"), tk[0])
            for i, w in enumerate(tk):
                if w not in LOVE_VERBS:
                    continue
                before = tk[max(0, i - 2):i]
                doubt = q or "ли" in tk or "наверное" in tk or "кажется" in tk
                negated = any(b in NEGATIONS for b in before) or (i >= 3 and tk[i - 3] in NEGATIONS and tk[i - 2] in LOVE_OBJECTS)
                win = tk[max(0, i - 3):i + 4]
                has_obj = any(b in LOVE_OBJECTS for b in win)
                nxt = tk[i + 1] if i + 1 < len(tk) else None
                ru_form = " ".join(b for b in win if b in LOVE_OBJECTS or b in LOVE_VERBS or b == "я")
                if "ли" in tk:
                    amb += 1
                elif negated:
                    neg += 1
                elif has_obj:
                    if doubt:
                        amb += 1
                    else:
                        love += 1
                        hit("ru", ru_form)
                elif nxt and (nxt in LOVE_OTHER_OBJECT or nxt not in LOVE_FREE_WORDS):
                    other += 1
                elif all(t in LOVE_FREE_WORDS for t in tk):
                    if doubt:
                        amb += 1
                    else:
                        love += 1
                        hit("ru", ru_form)
                else:
                    amb += 1
        kind = "love" if love else "ambiguous" if amb else "negated" if neg else "other" if other else None
        return {"kind": kind, "n": 1 if love else 0, "occ": love, "amb": amb, "neg": neg, "other": other,
                "langs": langs or None, "forms": forms or None}


# ── язык сообщения (то же, что detectLang в web/src/02-lang.js) ──
_UZ_FOLD_LAT = [(re.compile(r"o'|[óòŏôöō]"), "o"), (re.compile(r"g'|ğ"), "g"), (re.compile("ş"), "sh"), (re.compile("ç"), "ch"),
                (re.compile("x"), "h"), (re.compile("q"), "k"), (re.compile("'"), "")]
_UZ_FOLD_CYR = str.maketrans({"ў": "у", "қ": "к", "ғ": "г", "ҳ": "х", "э": "е", "ъ": None})


def uz_fold_lat(w: str) -> str:
    for rx, to in _UZ_FOLD_LAT:
        w = rx.sub(to, w)
    return w


def uz_fold_cyr(w: str) -> str:
    return w.translate(_UZ_FOLD_CYR)


def _read_list(p: Path) -> list:
    return [w.strip() for w in p.read_text(encoding="utf-8").splitlines() if w.strip()]


_LANG_DICT = None


def lang_dict():
    """слово → [(язык, место в частотном списке)]; None — словарей нет, язык не определяется."""
    global _LANG_DICT
    if _LANG_DICT is not None:
        return _LANG_DICT or None
    _LANG_DICT = {}
    if not RULES:
        return None
    exact: dict = {}

    def add(w, l, rank):
        if not w or " " in w or w.startswith("-"):
            return
        a = exact.setdefault(w, [])
        if not any(x[0] == l for x in a):
            a.append((l, rank))

    try:
        for l, n in RULES["lang"]["top"]:
            p = DATA / "ru_freq.txt" if l == "ru" else DATA / "freq" / f"{l}.txt"
            for i, w in enumerate(_read_list(p)[:n]):
                add(norm(w), l, i + 1)
        for i, w in enumerate(_read_list(DATA / "freq" / "ru-latn.txt")):
            add(norm(w), "ru-latn", i + 1)
    except OSError:
        print("Не найдены частотные словари в web/data — язык сообщений не определяется.", file=sys.stderr)
        return None
    _LANG_DICT = {"exact": exact, "uz_lat": RULES["lang"]["uz_lat"], "uz_cyr": RULES["lang"]["uz_cyr"]}
    return _LANG_DICT


_RX_CACHE: dict = {}


def _has(pat: str, t: str) -> bool:
    rx = _RX_CACHE.get(pat)
    if rx is None:
        rx = _RX_CACHE[pat] = re.compile(pat)
    return rx.search(t) is not None


_TOKEN_VOTES: dict = {}
_UZ_APOS_HINT = re.compile(r"^(?:o'clock|l'|d'|j'|qu'|c'|n'|m'|t'|s')")


def token_votes(t: str) -> list:
    """Голоса одного слова: [(язык, вес, словарное?)]; слово из нескольких списков делит голос по 1/месту."""
    v = _TOKEN_VOTES.get(t)
    if v is not None:
        return v
    v = []
    D = lang_dict()
    cyr = bool(D) and bool(IS_CYR.search(t))
    lat = bool(D) and not cyr and bool(IS_LAT.search(t))
    if cyr or lat:
        ls = list(D["exact"].get(t, ()))
        uzr = D["uz_lat"].get(uz_fold_lat(t)) if lat else D["uz_cyr"].get(uz_fold_cyr(t))
        if uzr:
            ls.append(("uz-latn" if lat else "uz-cyrl", uzr))
        if ls:
            inv = [(l, 1 / r) for l, r in ls]
            tot = sum(w for _, w in inv)
            kept = [(l, w) for l, w in inv if w / tot >= 0.1]
            kt = sum(w for _, w in kept)
            v += [(l, w / kt, True) for l, w in kept]
        if cyr:
            if _has("[ўҳ]", t):
                v.append(("uz-cyrl", 1.5))
            elif _has("[қғ]", t) and not _has("[әіңүұөһ]", t):
                v += [("uz-cyrl", 0.75), ("kk", 0.4)]
            if _has("[әіңүұөһ]", t):
                v.append(("kk", 1.5))
            if not ls and not _has("[ўқғҳәіңүұөһ]", t):
                if UZ_SUFFIX_CYR.search(t) and len(t) >= 5:
                    v.append(("uz-cyrl", 0.6))
                else:
                    v.append(("ru", 0.5 if RU_SUFFIX.search(t) or _has("[ыщь]", t) else 0.3))
        else:
            if _has("[a-z]'[a-z]", t) and _has("[og]'", t) and not _UZ_APOS_HINT.search(t):
                v.append(("uz-latn", 1.5))
            if "ı" in t:
                v.append(("tr", 1.5))
            if _has("[ğş]", t):
                v += [("tr", 0.9), ("uz-latn", 0.4)]
            if _has("[äß]", t):
                v.append(("de", 1))
            if _has("[öü]", t):
                v += [("de", 0.5), ("tr", 0.5)]
            if "ñ" in t:
                v.append(("es", 1.5))
            if _has("[ãõ]", t):
                v.append(("pt", 1.5))
            if "ç" in t:
                v += [("fr", 0.4), ("pt", 0.4), ("tr", 0.4)]
            if _has("[œæêîûëïùâ]", t):
                v.append(("fr", 0.8))
            if _has("[ìò]", t):
                v.append(("it", 1))
            if "è" in t:
                v += [("it", 0.5), ("fr", 0.5)]
            if _has("[íóúá]", t):
                v += [("es", 0.5), ("pt", 0.5)]
            if not ls and len(t) >= 5 and UZ_SUFFIX_LAT.search(t):
                v.append(("uz-latn", 0.6))
    v = [x if len(x) == 3 else (x[0], x[1], False) for x in v]
    if len(_TOKEN_VOTES) < 300000:
        _TOKEN_VOTES[t] = v
    return v


LANG_UND = ("und", ())


def detect_lang(toks: list) -> tuple:
    """(основной язык, все языки сообщения); больше одного — «смешанное» сообщение; ('und', ()) — не определить."""
    if not toks or not lang_dict():
        return LANG_UND
    sc = dict.fromkeys(LANG_LIST, 0.0)
    ws = dict.fromkeys(LANG_LIST, 0.0)
    votes = [token_votes(t) for t in toks]
    anyv = False
    for vv in votes:
        for l, w, word in vv:
            sc[l] += w
            if word:
                ws[l] += w
            anyv = True
    if not anyv:
        return LANG_UND
    bi, bs, ss = None, 0.0, 0.0
    for l in LANG_LIST:
        x = sc[l]
        if x > bs:
            ss, bs, bi = bs, x, l
        elif x > ss:
            ss = x
    if bs < 0.9:
        return LANG_UND
    # второй язык — только если у него есть уверенное слово, которого нет в словаре основного языка
    langs = [bi]
    for l in LANG_LIST:
        if l == bi or ws[l] < 0.9 or sc[l] < bs * 0.25:
            continue
        own = 0.0
        for vv in votes:
            if any(x[0] == bi and x[2] for x in vv):
                continue
            own += sum(w for ll, w, word in vv if ll == l and word)
        if own >= 0.75:
            langs.append(l)
    if ss >= bs * 0.85 and len(langs) < 2:
        return LANG_UND
    langs.sort(key=lambda l: -sc[l])
    return bi, tuple(langs)


def lang_name(l: str) -> str:
    return LOVE_LANG_NAMES.get(l) or LANG_NAMES.get(l) or l


# ───────────────────────────── загрузка ─────────────────────────────

def load_chat(path: str, chat_name: str | None):
    p = Path(path).expanduser()
    if p.is_dir():
        p = p / "result.json"
    if not p.exists():
        sys.exit(f"Не найден файл {p}. Нужен JSON-экспорт: Telegram Desktop → чат → ⋮ → Экспорт истории чата → "
                 f"формат «Машиночитаемый JSON».")
    with open(p, encoding="utf-8") as f:
        data = json.load(f)
    if "messages" in data:
        return data
    chats = data.get("chats", {}).get("list", [])
    if not chats:
        sys.exit("В файле нет сообщений. Это точно JSON-экспорт Telegram?")
    if chat_name:
        found = [c for c in chats if chat_name.casefold() in str(c.get("name", "")).casefold()]
        if not found:
            sys.exit(f"Чат «{chat_name}» не найден. Есть: " + ", ".join(str(c.get('name')) for c in chats[:30]))
        return max(found, key=lambda c: len(c.get("messages", [])))
    personal = [c for c in chats if c.get("type") == "personal_chat"] or chats
    best = max(personal, key=lambda c: len(c.get("messages", [])))
    print(f"В экспорте несколько чатов, беру самый большой личный: «{best.get('name')}». "
          f"Другой чат — через --chat.", file=sys.stderr)
    return best


class Msg:
    __slots__ = ("id", "dt", "day", "sid", "text", "toks", "fwd", "media", "duration", "links",
                 "sticker", "edited", "reply", "service", "action", "raw")


def parse_messages(chat: dict, day_start: int, names_override: dict[str, str], tz: str | None = None):
    zone = None
    if tz:
        from zoneinfo import ZoneInfo
        zone = ZoneInfo(tz)
    msgs: list[Msg] = []
    last_name: dict[str, str] = {}
    for m in chat.get("messages", []):
        try:
            if zone and m.get("date_unixtime"):
                # время в выбранном часовом поясе, а не в том, где делали экспорт
                dt = datetime.fromtimestamp(int(m["date_unixtime"]), zone).replace(tzinfo=None)
            else:
                dt = datetime.fromisoformat(m["date"])
        except (KeyError, ValueError, TypeError):
            continue
        x = Msg()
        x.raw = m
        x.id = m.get("id")
        x.dt = dt
        x.day = (dt - timedelta(hours=day_start)).date()
        x.service = m.get("type") != "message"
        x.action = m.get("action")
        sid = str(m.get("from_id") or m.get("actor_id") or m.get("from") or m.get("actor") or "unknown")
        nm = m.get("from") if not x.service else m.get("actor")
        if nm:
            last_name[sid] = nm
        x.sid = sid
        x.text = flat_text(m.get("text"))
        x.toks = [squeeze(t) for t in tokens(URL_RE.sub(" ", x.text))]
        x.fwd = bool(m.get("forwarded_from") or m.get("forwarded_from_id") or m.get("saved_from"))
        mt = m.get("media_type")
        if m.get("photo"):
            mt = "photo"
        elif not mt and m.get("file"):
            mt = "file"
        elif not mt and m.get("location_information"):
            mt = "location"
        elif not mt and m.get("poll"):
            mt = "poll"
        elif not mt and m.get("contact_information"):
            mt = "contact"
        x.media = mt
        x.duration = m.get("duration_seconds") or 0
        x.links = count_links(m)
        x.sticker = m.get("sticker_emoji")
        x.edited = bool(m.get("edited"))
        x.reply = m.get("reply_to_message_id") is not None
        msgs.append(x)
    msgs.sort(key=lambda z: (z.dt, z.id or 0))

    names = {}
    for sid, nm in last_name.items():
        names[sid] = nm
    for key, new in names_override.items():
        for sid, nm in list(names.items()):
            if key in (sid, nm) or key.casefold() == str(nm).casefold():
                names[sid] = new
    return msgs, names


# ───────────────────────────── анализ ─────────────────────────────

def language_summary(people, lang_by, und, mixed, switches, pairs, love_lang, love_forms) -> dict:
    """Языки переписки. Язык «заметен» при 3%+ сообщений с определённым языком и 20+ сообщениях;
    multi — заметных языков хотя бы два (в обычной русской переписке раздела «языки» нет)."""
    tot = Counter()
    for sid in people:
        tot.update(lang_by[sid])
    known = sum(tot.values())
    rows = [(l, n, n / known * 100 if known else 0) for l, n in tot.most_common()]
    sig = [l for l, n, sh in rows if sh >= 3 and n >= 20]
    per = {}
    for sid in people:
        k = sum(lang_by[sid].values())
        per[sid] = {"known": k, "share": {l: lang_by[sid][l] / k * 100 for l in lang_by[sid]} if k else {},
                    "main": lang_by[sid].most_common(1)[0][0] if k else None,
                    "mixed": mixed[sid], "switches": switches[sid], "und": und[sid], "love": love_lang[sid]}
    love = Counter()
    for sid in people:
        love.update(love_lang[sid])
    return {"rows": rows, "sig": sig, "multi": len(sig) >= 2, "known": known, "und": sum(und.values()),
            "mixed": sum(mixed.values()), "pairs": pairs.most_common(5), "per": per, "love": love,
            "love_forms": love_forms.most_common(12)}


def analyze(msgs: list[Msg], names: dict, args) -> dict:
    # период
    real_all = [m for m in msgs if not m.service]
    if not real_all:
        sys.exit("В чате нет сообщений.")
    if args.all:
        start, end = real_all[0].day, real_all[-1].day
    elif args.date_from or args.date_to:
        start = date.fromisoformat(args.date_from) if args.date_from else real_all[0].day
        end = date.fromisoformat(args.date_to) if args.date_to else real_all[-1].day
    else:
        year = args.year or real_all[-1].day.year
        start, end = date(year, 1, 1), date(year, 12, 31)
    start = max(start, real_all[0].day)
    # будущие дни (конец года ещё не наступил) не считаются днями тишины
    end = min(end, real_all[-1].day, date.today())
    if start > end:
        sys.exit("В выбранном периоде нет сообщений.")

    inrange = [m for m in msgs if start <= m.day <= end]
    service = [m for m in inrange if m.service]
    allreal = [m for m in inrange if not m.service]
    fwd = [m for m in allreal if m.fwd]
    real = [m for m in allreal if not m.fwd]          # всё, кроме репостов
    if not real:
        sys.exit("В периоде только репосты/служебные сообщения.")

    cnt = Counter(m.sid for m in real)
    people = [sid for sid, _ in cnt.most_common()]
    if args.me:
        me = [sid for sid in people if args.me.casefold() in (sid.casefold(), str(names.get(sid, "")).casefold())]
        if not me:
            print(f"--me: «{args.me}» не найден среди: " + ", ".join(str(names.get(s, s)) for s in people), file=sys.stderr)
        people = me[:1] + [sid for sid in people if sid not in me[:1]]
    if args.max_people and len(people) > args.max_people:
        people = people[:args.max_people]
    pset = set(people)
    for sid in people:
        names.setdefault(sid, sid)

    ignore = {norm(w) for w in args.ignore_words}
    fillers = [norm(f) for f in (args.fillers or FILLERS)]
    filler_single = {f for f in fillers if " " not in f}
    filler_res = {f: re.compile(r"(?<![^\W_])(?<!-)" + re.escape(f) + r"(?![^\W_])(?!-)") for f in fillers}
    stop = (set() if args.keep_stopwords else STOPWORDS) | filler_single | ignore

    S: dict = {"start": start, "end": end, "people": people, "names": names}
    pp = {sid: defaultdict(int) for sid in people}
    words_by = {sid: Counter() for sid in people}
    all_words_by = {sid: Counter() for sid in people}
    cute_by = {sid: Counter() for sid in people}
    filler_by = {sid: Counter() for sid in people}
    emoji_by = {sid: Counter() for sid in people}
    sticker_by = {sid: Counter() for sid in people}
    ritual_by = {sid: Counter() for sid in people}
    phrases = Counter()
    phrase_by = defaultdict(Counter)
    repeat_msgs = {sid: Counter() for sid in people}
    question_msgs = Counter()
    hours = {sid: [0] * 24 for sid in people}
    heat = [[0] * 24 for _ in range(7)]
    months = defaultdict(lambda: defaultdict(int))
    weekday = {sid: [0] * 7 for sid in people}
    love_days = Counter()
    first_love = {}
    longest_laugh = ("", None, None)
    longest_msg = None
    grammar = {sid: defaultdict(int) for sid in people}
    # языки: сообщений на каждом языке, смешанных, переключений, признаний по языкам, ошибок по языкам
    lang_by = {sid: Counter() for sid in people}
    lang_und, lang_mixed, lang_switch = Counter(), Counter(), Counter()
    lang_pairs = Counter()
    last_lang: dict = {}
    love_lang = {sid: Counter() for sid in people}
    love_forms = Counter()
    lang_words = {sid: Counter() for sid in people}
    lang_err = {sid: Counter() for sid in people}
    err_examples = {sid: Counter() for sid in people}

    for m in fwd:
        if m.sid in pset:
            pp[m.sid]["fwd"] += 1

    for m in real:
        sid = m.sid
        if sid not in pset:
            continue
        P = pp[sid]
        P["msgs"] += 1
        P["chars"] += len(m.text)
        P["words"] += len(m.toks)
        if m.edited:
            P["edited"] += 1
        if m.reply:
            P["replies"] += 1
        if m.links:
            P["links"] += m.links
        if m.media:
            P["media_" + m.media] += 1
            if m.media in ("voice_message", "video_message", "audio_file", "video_file"):
                P["dur_" + m.media] += m.duration
        if m.sticker:
            sticker_by[sid][m.sticker] += 1
        h = m.dt.hour
        hours[sid][h] += 1
        heat[m.dt.weekday()][h] += 1
        weekday[sid][m.day.weekday()] += 1
        months[(m.day.year, m.day.month)][sid] += 1
        if 0 <= h < 5:
            P["night"] += 1
        if m.toks or m.text.strip():
            P["text_msgs"] += 1

        text = m.text
        low = norm(text)
        toks = m.toks
        if not text.strip():
            continue

        # язык сообщения
        lg, lgs = detect_lang(toks)
        if lg == "und":
            lang_und[sid] += 1
        else:
            lang_by[sid][lg] += 1
            if len(lgs) > 1:
                lang_mixed[sid] += 1
                lang_pairs["+".join(sorted(lgs[:2]))] += 1
            if last_lang.get(sid) and last_lang[sid] != lg:
                lang_switch[sid] += 1
            last_lang[sid] = lg

        # любовь
        lv = classify_love(text)
        for l, n in (lv.get("langs") or {}).items():
            love_lang[sid][l] += n
        for l, f in lv.get("forms") or ():
            love_forms[(l, f)] += 1
        P["love_ambiguous"] += 1 if lv["kind"] == "ambiguous" else 0
        P["love_negated"] += 1 if lv["kind"] == "negated" else 0
        P["love_other"] += 1 if lv["kind"] == "other" else 0
        if lv["kind"] == "love":
            P["love_msgs"] += 1
            P["love_words"] += lv["occ"]
            love_days[m.day] += 1
            if sid not in first_love:
                first_love[sid] = m.dt
        # эмодзи, сердечки, смех
        em = emojis(text)
        for e in em:
            emoji_by[sid][e] += 1
        P["emoji"] += len(em)
        P["hearts"] += sum(1 for e in em if e[:1] in HEARTS)
        laugh_em = sum(1 for e in em if e[:1] in LAUGH_EMOJI)
        lt = [t for t in toks if LAUGH_TOKEN_RE.match(t)]
        if lt or laugh_em:
            P["laugh_msgs"] += 1
            P["laugh_tokens"] += len(lt) + laugh_em
            for t in lt:
                if len(t) > len(longest_laugh[0]):
                    longest_laugh = (t, sid, m.dt)
        P["smiles"] += len(SMILE_BRACKET_RE.findall(text))
        P["sad"] += len(SAD_BRACKET_RE.findall(text))
        # вопросы
        if QUESTION_RE.search(text):
            P["questions"] += 1
            q = " ".join(toks)
            if 1 <= len(toks) <= 6:
                question_msgs[q + "?"] += 1
        if text.strip().endswith("!") or "!" in text:
            P["exclaim"] += 1
        # капс
        letters = [c for c in text if c.isalpha()]
        if len(letters) >= 5 and all(c.isupper() for c in letters):
            P["caps"] += 1
        # ритуалы
        for k, rx in RITUALS_RE.items():
            n = len(rx.findall(low))
            if n:
                ritual_by[sid][k] += n
        # мы / я
        P["we"] += sum(1 for t in toks if t in ("мы", "нас", "нам", "нами", "наш", "наша", "наше", "наши", "нашим",
                                                 "наших", "нашей", "нашего"))
        P["i"] += sum(1 for t in toks if t in ("я", "меня", "мне", "мной", "мой", "моя", "мое", "мои"))
        # паразиты
        joined = " " + " ".join(toks) + " "
        for f, rx in filler_res.items():
            n = len(rx.findall(joined))
            if n:
                filler_by[sid][f] += n
                P["fillers"] += n
        # милые слова и слова; ласковая фраза («gullar malikasi») считается один раз, слова внутри неё — нет
        in_phrase = set()
        lowj = " ".join(toks)
        if CUTE_PHRASE_ANY is not None and CUTE_PHRASE_ANY.search(lowj):
            starts, o = [], 0
            for t in toks:
                starts.append(o)
                o += len(t) + 1
            for label, rx in CUTE_PHRASE_RE:
                for x in rx.finditer(lowj):
                    cute_by[sid][label] += 1
                    P["cute"] += 1
                    in_phrase.update(i for i, s0 in enumerate(starts) if x.start() <= s0 < x.end())
        clean = []
        for ti, t in enumerate(toks):
            if LAUGH_TOKEN_RE.match(t):
                continue
            clean.append(t)
            all_words_by[sid][t] += 1
            if ti not in in_phrase:
                for label, rx in CUTE_RE.items():
                    if rx.match(t):
                        cute_by[sid][label] += 1
                        P["cute"] += 1
                        break
            if len(t) > 1 and t not in stop and not t.isdigit():
                words_by[sid][t] += 1
        # фразочки: n-граммы
        for n in (2, 3):
            for i in range(len(clean) - n + 1):
                g = clean[i:i + n]
                if any(w in ignore for w in g):
                    continue
                if sum(1 for w in g if w not in stop and len(w) > 1) == 0:
                    continue
                if g[0] in stop and g[-1] in stop and n == 2:
                    continue
                key = " ".join(g)
                phrases[key] += 1
                phrase_by[key][sid] += 1
        if 2 <= len(clean) <= 7:
            repeat_msgs[sid][" ".join(clean)] += 1
        # самое длинное сообщение
        if longest_msg is None or len(toks) > longest_msg[0]:
            longest_msg = (len(toks), sid, m.dt, text)
        # грамотность: каждое слово проверяется словарём ошибок своего языка, делим на слова этих же языков;
        # русские проверки — только для русской кириллицы (узбекская и казахская их не «портят»)
        G = grammar[sid]
        ru_off = lg in ("uz-cyrl", "kk") and "ru" not in lgs
        if not ru_off:
            ru_w = sum(1 for t in toks if RU_WORD_RE.match(t))
            G["words"] += ru_w
            lang_words[sid]["ru"] += ru_w
            for t in toks:
                if t in ERROR_WORDS or (NO_SOFT_SIGN_RE.match(t) and t not in NO_SOFT_SIGN_OK and "ты" in toks):
                    G["errors"] += 1
                    err_examples[sid][t] += 1
                if t in SLANG_WORDS:
                    G["slang"] += 1
            for mm in NO_HYPHEN_RE.finditer(low):
                G["errors"] += 1
                err_examples[sid][mm.group(0).strip()] += 1
            for mm in COMMA_CONJ_RE.finditer(text.lower()):
                G["comma_total"] += 1
                G["comma_ok"] += bool(mm.group(1))
        elangs = [l for l in lgs if l in INTL_ERRORS]
        kb = "uz-cyrl" in elangs and re.search("[ўқғҳ]", low) is not None
        for l in elangs:
            cyr_l, D, SL = l == "uz-cyrl", INTL_ERRORS[l], INTL_SLANG.get(l, ())
            n = 0
            for t in toks:
                if cyr_l != bool(IS_CYR.search(t)) or not re.search(r"[^\W\d_]", t):
                    continue
                n += 1
                if t in D or (kb and cyr_l and t in UZC_ERRORS_KB):
                    G["errors"] += 1
                    G["intl_errors"] += 1
                    lang_err[sid][l] += 1
                    err_examples[sid][t] += 1
                if t in SL:
                    G["slang"] += 1
            if l == "en" and EN_OF_RE is not None:
                for mm in EN_OF_RE.finditer(low):
                    G["errors"] += 1
                    G["intl_errors"] += 1
                    lang_err[sid][l] += 1
                    err_examples[sid][mm.group(0)] += 1
            G["words"] += n
            lang_words[sid][l] += n
        if len(toks) >= 3:
            first_letter = next((c for c in text.strip() if c.isalpha()), "")
            if first_letter:
                G["cap_total"] += 1
                G["cap_ok"] += first_letter.isupper()
        if "ё" in low or "ё" in text:
            G["yo"] += 1

    # ── по дням ──
    by_day: dict[date, dict] = {}
    d = start
    while d <= end:
        by_day[d] = {"cnt": Counter(), "words": Counter(), "first": None, "first_dt": None, "last": None}
        d += timedelta(days=1)
    for m in real:
        if m.sid not in pset:
            continue
        D = by_day[m.day]
        D["cnt"][m.sid] += 1
        D["words"][m.sid] += len(m.toks)
        if D["first"] is None:
            D["first"], D["first_dt"] = m.sid, m.dt
        D["last"] = m.sid
    metric = args.daily_metric
    for D in by_day.values():
        src = D["words"] if metric == "words" else D["cnt"]
        if not src:
            D["winner"] = None
            continue
        top = src.most_common()
        D["winner"] = "tie" if len(top) > 1 and top[0][1] == top[1][1] else top[0][0]
    first_cnt = Counter(D["first"] for D in by_day.values() if D["first"])
    win_cnt = Counter(D["winner"] for D in by_day.values() if D["winner"])
    silent = [d for d, D in by_day.items() if not D["first"]]

    # ── серии и тишина ──
    best_streak, cur, cur_start, best_range = 0, 0, None, None
    for d, D in by_day.items():
        if D["first"]:
            cur += 1
            if cur == 1:
                cur_start = d
            if cur > best_streak:
                best_streak, best_range = cur, (cur_start, d)
        else:
            cur = 0
    longest_gap = (timedelta(0), None, None)
    for a, b in zip(real, real[1:]):
        g = b.dt - a.dt
        if g > longest_gap[0]:
            longest_gap = (g, a.dt, b.dt)

    # ── ответы, разговоры, «пачки» ──
    reply_times = {sid: [] for sid in people}
    conv_start = Counter()
    convs = []
    turns = Counter()
    turn_len = {sid: [] for sid in people}
    gap_limit = timedelta(minutes=args.gap_minutes)
    seq = [m for m in real if m.sid in pset]
    cstart = None
    run_sid, run_n = None, 0
    for i, m in enumerate(seq):
        prev = seq[i - 1] if i else None
        if prev is None or m.dt - prev.dt > gap_limit:
            if cstart is not None:
                convs.append((cstart[0], prev.dt, cstart[1], i - cstart[2]))
            cstart = (m.dt, m.sid, i)
            conv_start[m.sid] += 1
        if prev is not None and prev.sid != m.sid and m.dt - prev.dt <= timedelta(hours=6):
            reply_times[m.sid].append((m.dt - prev.dt).total_seconds())
        if m.sid != run_sid:
            if run_sid is not None:
                turn_len[run_sid].append(run_n)
            run_sid, run_n = m.sid, 0
            turns[m.sid] += 1
        run_n += 1
    if run_sid is not None:
        turn_len[run_sid].append(run_n)
    if cstart is not None and seq:
        convs.append((cstart[0], seq[-1].dt, cstart[1], len(seq) - cstart[2]))
    longest_conv = max(convs, key=lambda c: c[1] - c[0]) if convs else None
    biggest_conv = max(convs, key=lambda c: c[3]) if convs else None

    # ── звонки ──
    calls = {"count": 0, "dur": 0, "missed": 0, "by": Counter()}
    for m in service:
        if m.action == "phone_call" or m.action == "group_call":
            calls["count"] += 1
            calls["dur"] += m.raw.get("duration_seconds") or 0
            if m.raw.get("discard_reason") in ("missed", "busy", "hangup") and not m.raw.get("duration_seconds"):
                calls["missed"] += 1
            calls["by"][m.sid] += 1
        if m.sid in pset and m.action == "phone_call":
            pp[m.sid]["calls"] += 1

    # ── оценки грамотности и милоты ──
    for sid in people:
        G = grammar[sid]
        w = max(G["words"], 1)
        err_rate = G["errors"] / w * 100
        slang_rate = G["slang"] / w * 100
        e1 = max(0.0, 1 - err_rate / 3)
        e2 = max(0.0, 1 - slang_rate / 8)
        cap = G["cap_ok"] / G["cap_total"] if G["cap_total"] else 0.5
        com = G["comma_ok"] / G["comma_total"] if G["comma_total"] else 0.5
        G["err_rate"], G["slang_rate"], G["cap"], G["comma"] = err_rate, slang_rate, cap, com
        G["score"] = round(100 * (0.4 * e1 + 0.15 * e2 + 0.2 * cap + 0.25 * com))
        # по языкам: ошибок на 100 слов этого языка (где слов хватает)
        ru_err = G["errors"] - G["intl_errors"]
        G["by_lang"] = {l: {"words": n, "errors": ru_err if l == "ru" else lang_err[sid][l],
                            "rate": (ru_err if l == "ru" else lang_err[sid][l]) / n * 100}
                        for l, n in lang_words[sid].items() if n >= 100}
        G["examples"] = err_examples[sid]
        P = pp[sid]
        n = max(P["msgs"], 1)
        P["cute_score"] = (P["cute"] * 2 + P["love_words"] * 3 + P["hearts"] * 2 + P["smiles"] * 0.5
                           + ritual_by[sid]["целую"] * 2 + ritual_by[sid]["обнимаю"] * 2 + ritual_by[sid]["скучаю"] * 2
                           ) / n * 100

    # ── общие слова и словечки ──
    common = Counter()
    if len(people) >= 2:
        all_keys = set.intersection(*(set(words_by[s]) for s in people))
        for wd in all_keys:
            common[wd] = min(words_by[s][wd] for s in people)
    signature = {}
    total_words = Counter()
    for s in people:
        total_words.update(words_by[s])
    for s in people:
        sig = []
        for wd, c in words_by[s].most_common(3000):
            tot = total_words[wd]
            if c >= args.min_signature and c / tot >= 0.8 and len(wd) > 2:
                sig.append((wd, c))
            if len(sig) >= 8:
                break
        signature[s] = sig

    # фразочки: убрать биграммы, поглощённые частой триграммой
    top_ph = []
    for ph, c in phrases.most_common(400):
        if c < 3:
            break
        if any(ph in big and phrases[big] >= c * 0.8 for big, _ in top_ph if big != ph):
            continue
        top_ph = [(b, bc) for b, bc in top_ph if not (b in ph and c >= bc * 0.8)]
        top_ph.append((ph, c))
        if len(top_ph) >= args.top:
            break

    S.update(
        pp=pp, words_by=words_by, all_words_by=all_words_by, cute_by=cute_by, filler_by=filler_by,
        emoji_by=emoji_by, sticker_by=sticker_by, ritual_by=ritual_by, phrases=top_ph, phrase_by=phrase_by,
        repeat_msgs=repeat_msgs, question_msgs=question_msgs, hours=hours, heat=heat, months=months,
        weekday=weekday, love_days=love_days, first_love=first_love, longest_laugh=longest_laugh,
        longest_msg=longest_msg, grammar=grammar, by_day=by_day, first_cnt=first_cnt, win_cnt=win_cnt,
        silent=silent, best_streak=(best_streak, best_range), longest_gap=longest_gap,
        reply_times=reply_times, conv_start=conv_start, convs=convs, longest_conv=longest_conv,
        biggest_conv=biggest_conv, turns=turns, turn_len=turn_len, calls=calls, common=common,
        signature=signature, total=len(real), total_fwd=len(fwd), total_all=len(allreal),
        first_msg=real[0], last_msg=real[-1], days_total=len(by_day),
        lang=language_summary(people, lang_by, lang_und, lang_mixed, lang_switch, lang_pairs, love_lang, love_forms),
    )
    return S


# ───────────────────────────── HTML ─────────────────────────────

CSS = r"""
:root{
  --page:#E8E3D6;--paper:#F4F0E6;--ink:#111;--ink2:#55524B;--rule:#111;--grid:#D9D3C4;
  --c0:#2B3BE6;--c1:#FF4A1C;--c2:#1C8A5A;--c3:#C98A00;--c4:#8A3FD1;--c5:#6B6B6B;--tie:#B8B2A3;
  --tipbg:#111;--tipfg:#F4F0E6;
}
@media (prefers-color-scheme: dark){:root{
  --page:#0E0E11;--paper:#17171B;--ink:#F1EDE3;--ink2:#A6A29A;--rule:#F1EDE3;--grid:#2A2A30;
  --c0:#7380FF;--c1:#F5653E;--c2:#3DB383;--c3:#D9A52B;--c4:#A979E6;--c5:#9A9A9A;--tie:#55534E;
  --tipbg:#F1EDE3;--tipfg:#111;
}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--page);color:var(--ink);
  font-family:"Inter Tight","Inter","Helvetica Neue",Helvetica,Arial,sans-serif;
  -webkit-font-smoothing:antialiased;font-feature-settings:"tnum" 1}
.mono{font-family:"JetBrains Mono","SF Mono",ui-monospace,Menlo,Consolas,monospace}
.wrap{max-width:1320px;margin:0 auto;padding:40px 20px 80px}
.top{display:flex;justify-content:space-between;align-items:end;gap:20px;margin:0 4px 28px;flex-wrap:wrap}
.top h1{font-size:clamp(34px,6vw,72px);letter-spacing:-.04em;line-height:.9;margin:0;font-weight:800}
.top p{margin:0;color:var(--ink2);font-size:15px;max-width:420px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:20px;align-items:start}
.card{background:var(--paper);padding:30px 32px 28px;container-type:inline-size;border-radius:3px;
  box-shadow:0 1px 0 rgba(0,0,0,.04)}
.card.wide{grid-column:1/-1}
.hd{display:flex;align-items:center;gap:14px;font-size:14px;font-weight:700;padding-bottom:12px;
  border-bottom:2px solid var(--rule);margin-bottom:22px}
.hd .q{width:30px;height:22px;flex:none}
.hd .t{flex:1;font-size:17px;letter-spacing:-.01em}
.hd .y,.hd .n{font-family:"JetBrains Mono","SF Mono",ui-monospace,Menlo,monospace;font-size:13px;margin-left:22px}
.kicker{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--ink2);margin:0 0 6px;font-weight:600}
h2{font-size:clamp(26px,6.4cqi,44px);letter-spacing:-.035em;line-height:.98;margin:0 0 18px;font-weight:800}
.big{display:flex;align-items:center;gap:4cqi;margin:-6px 0 14px}
.big .num{font-size:clamp(70px,25cqi,190px);font-weight:900;letter-spacing:-.07em;line-height:.82}
.big .unit{font-size:clamp(24px,7.4cqi,58px);font-weight:800;letter-spacing:-.04em;line-height:1.02}
.big.sm .num{font-size:clamp(56px,17cqi,130px)}
.legend{list-style:none;padding:0;margin:18px 0 4px}
.legend li{display:flex;align-items:center;gap:14px;font-size:clamp(17px,4.4cqi,30px);letter-spacing:-.02em;
  line-height:1.15;margin:6px 0;font-weight:500}
.sw{display:inline-block;width:.62em;height:.62em;border-radius:50%;flex:none;background:var(--c)}
.sw.e{background:transparent;box-shadow:inset 0 0 0 2px var(--ink)}
.sw.t{background:linear-gradient(90deg,var(--c0) 50%,var(--c1) 50%)}
.foot{border-top:2px solid var(--rule);margin-top:22px;padding-top:16px;font-size:clamp(20px,5.6cqi,44px);
  font-weight:800;letter-spacing:-.035em;line-height:1.05}
.foot.sm{font-size:clamp(15px,3.4cqi,22px);font-weight:600;letter-spacing:-.01em;color:var(--ink)}
.note{font-size:13px;color:var(--ink2);margin-top:12px;line-height:1.4}
/* точки по дням */
.dg{display:grid;grid-template-columns:auto 1fr;gap:clamp(2px,.7cqi,6px) 8px;align-items:center}
.dg .ml{font-size:10px;color:var(--ink2);text-transform:uppercase;letter-spacing:.04em;width:28px}
.dots{display:grid;grid-template-columns:repeat(31,minmax(0,1fr));gap:clamp(2px,.55cqi,5px)}
.dot{aspect-ratio:1;border-radius:50%;background:var(--c);display:block;cursor:default}
.dot.e{background:transparent;box-shadow:inset 0 0 0 1.5px var(--ink)}
.dot.t{background:linear-gradient(90deg,var(--c0) 50%,var(--c1) 50%)}
.dot.x{visibility:hidden}
.dot:hover{outline:2px solid var(--ink);outline-offset:1px}
/* сплит-бар */
.split{display:flex;gap:2px;height:44px;margin:6px 0 14px}
.split span{background:var(--c);border-radius:4px;min-width:3px}
/* столбики */
.bars{display:flex;align-items:flex-end;gap:clamp(3px,1cqi,10px);height:200px;border-bottom:1px solid var(--ink);
  padding-top:22px;position:relative}
.bars .g{flex:1;display:flex;align-items:flex-end;gap:2px;height:100%;position:relative}
.bars .b{flex:1;background:var(--c);border-radius:4px 4px 0 0;min-height:2px;position:relative}
.bars .stack{flex:1;display:flex;flex-direction:column-reverse;gap:2px;height:100%;justify-content:flex-start}
.bars .stack .s{background:var(--c);min-height:0}
.bars .stack .s:last-child{border-radius:4px 4px 0 0}
.bars .lbl{position:absolute;bottom:100%;left:50%;transform:translate(-50%,-4px);font-size:11px;font-weight:700;
  white-space:nowrap;color:var(--ink)}
.axis{display:flex;gap:clamp(3px,1cqi,10px);margin-top:6px}
.axis span{flex:1;text-align:center;font-size:10px;color:var(--ink2);text-transform:uppercase;letter-spacing:.03em}
.peak .g:not(.pk) .s{opacity:.92}
/* теплокарта */
.hm{display:grid;grid-template-columns:22px repeat(24,minmax(0,1fr));gap:2px;margin-top:6px}
.hm .cl{font-size:10px;color:var(--ink2);display:flex;align-items:center}
.hm .cell{aspect-ratio:1;border-radius:clamp(1px,.4cqi,3px);min-width:0;background:color-mix(in oklab,var(--c0) var(--p),var(--paper))}
.hm .hl{font-size:9px;color:var(--ink2);text-align:center}
/* таблица сравнения */
.vs{width:100%;border-collapse:collapse;font-size:15px}
.vs th{font-weight:600;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--ink2);
  padding:0 0 8px;border-bottom:1px solid var(--ink)}
.vs th.p{text-align:right}
.vs td{padding:9px 0;border-bottom:1px solid var(--grid);vertical-align:middle}
.vs td.v{text-align:right;white-space:nowrap;padding-left:14px;font-variant-numeric:tabular-nums}
.vs td.v.w{font-weight:800}
.vs td.v .mb{display:block;height:4px;border-radius:2px;background:var(--c);margin:5px 0 0 auto}
/* списки слов */
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px 28px}
.wl{list-style:none;margin:0;padding:0;counter-reset:w}
.wl li{display:grid;grid-template-columns:22px 1fr auto;align-items:baseline;gap:6px;padding:6px 0;
  border-bottom:1px solid var(--grid);counter-increment:w}
.wl li::before{content:counter(w);font-size:11px;color:var(--ink2);font-family:"JetBrains Mono",ui-monospace,monospace}
.wl .w{font-size:17px;font-weight:600;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis}
.wl .c{font-size:14px;font-variant-numeric:tabular-nums;font-weight:700}
.wl .mb{grid-column:2/4;display:flex;gap:2px;height:5px}
.wl .mb i{background:var(--c);border-radius:2px;display:block}
.ph{font-size:13px;font-weight:700;margin:0 0 8px;display:flex;align-items:center;gap:8px}
.ph .sw{width:10px;height:10px}
/* плитки */
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));padding:1px}
.tile{background:var(--paper);padding:14px 14px 12px;min-height:118px;display:flex;flex-direction:column;
  outline:2px solid var(--ink);outline-offset:-1px;margin:0 -1px -1px 0}
.tile .tn{font-size:clamp(24px,6.4cqi,40px);font-weight:900;letter-spacing:-.05em;line-height:1}
.tile .tl{font-size:13px;font-weight:600;margin-top:4px}
.tile .ts{font-size:12px;color:var(--ink2);margin-top:auto;padding-top:8px;line-height:1.35}
.emo{font-size:26px;letter-spacing:4px;line-height:1.5}
.quote{font-size:18px;line-height:1.4;border-left:4px solid var(--c);padding:4px 0 4px 14px;margin:10px 0;
  letter-spacing:-.01em}
.meta{font-size:12px;color:var(--ink2);font-family:"JetBrains Mono",ui-monospace,monospace}
.score{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:18px;margin-bottom:12px}
.score .sn{font-size:clamp(56px,16cqi,110px);font-weight:900;letter-spacing:-.06em;line-height:.85}
.score .who{display:flex;gap:8px;align-items:center;font-weight:700;font-size:16px;margin-bottom:8px}
/* табличный вид */
details{margin-top:20px;background:var(--paper);border-radius:3px;padding:18px 24px}
details summary{cursor:pointer;font-weight:800;font-size:18px;letter-spacing:-.01em}
.tbl{overflow:auto;max-height:70vh;margin-top:14px}
.tbl table{border-collapse:collapse;font-size:13px;width:100%;font-variant-numeric:tabular-nums}
.tbl th,.tbl td{padding:5px 10px;border-bottom:1px solid var(--grid);text-align:right;white-space:nowrap}
.tbl th{position:sticky;top:0;background:var(--paper);text-align:right;font-weight:700}
.tbl td:first-child,.tbl th:first-child,.tbl td.l{text-align:left}
#tip{position:fixed;pointer-events:none;background:var(--tipbg);color:var(--tipfg);padding:8px 10px;border-radius:6px;
  font-size:12.5px;line-height:1.4;white-space:pre-line;opacity:0;transition:opacity .08s;z-index:9;max-width:280px;
  font-weight:500}
@media (max-width:560px){.card{padding:22px 18px}.hd .y{display:none}}
@media print{body:not(.squares){background:#fff}.card{break-inside:avoid;box-shadow:none}#tip{display:none}}
/* квадратные карточки для Threads / Instagram */
.btn{font:inherit;font-weight:700;font-size:14px;background:var(--ink);color:var(--paper);border:0;border-radius:999px;
  padding:11px 18px;cursor:pointer;white-space:nowrap}
.btn.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 2px var(--ink)}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
body:not(.squares) #sq{display:none}
body.squares{--page:#E8E3D6;--paper:#F4F0E6;--ink:#111;--ink2:#55524B;--rule:#111;--grid:#D9D3C4;
  --c0:#2B3BE6;--c1:#FF4A1C;--c2:#1C8A5A;--c3:#C98A00;--c4:#8A3FD1;--c5:#6B6B6B;--tie:#B8B2A3;
  background:var(--page);color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
body.squares #app,body.squares #tip{display:none}
body.squares #sq{display:block;padding:24px 0}
.sqbar{position:sticky;top:0;z-index:5;display:flex;gap:10px;justify-content:center;padding:12px;background:var(--page)}
.sqw{width:min(1080px,calc(100vw - 24px));aspect-ratio:1/1;position:relative;overflow:hidden;
  background:var(--paper);margin:0 auto 24px}
.stage{position:absolute;left:0;top:0;transform-origin:0 0;background:var(--paper)}
.stage .card{position:absolute;left:0;top:0;box-shadow:none;border-radius:0;margin:0;padding:44px 48px 40px}
.stage .dot:hover{outline:none}
.stage .wl li:nth-child(n+9),.stage .cols .wl li:nth-child(n+6){display:none}
@media print{
  @page{size:1080px 1080px;margin:0}
  body.squares{background:var(--paper)}
  body.squares #sq{padding:0}
  .sqbar{display:none}
  .sqw{width:1080px;height:1080px;margin:0;break-after:page;page-break-after:always}
}
"""

JS = r"""
// Общий код отчёта: подсказки при наведении и квадратные карточки.
// Вшивается и в страницу-приложение, и в сохранённый дашборд (.html).
(function () {
  'use strict';
  const tip = document.getElementById('tip');
  function show(e) {
    const t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!t) { tip.style.opacity = 0; return; }
    tip.textContent = t.dataset.tip; tip.style.opacity = 1;
    const r = tip.getBoundingClientRect(); let x = e.clientX + 14, y = e.clientY + 14;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('mousemove', show);
  document.addEventListener('click', show);
  document.addEventListener('scroll', () => { tip.style.opacity = 0; }, { passive: true });

  function button(text, cls, onclick) {
    const b = document.createElement('button');
    b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = text; b.onclick = onclick; return b;
  }

  // Каждая карточка → квадрат. Карточка верстается в натуральную величину (без transform внутри),
  // квадрат подгоняется под неё, а уже готовый квадрат масштабируется под ширину окна или страницы PDF.
  function fit(st) {
    const cl = st.querySelector('.card'); let best = null;
    st.style.transform = 'none'; st.style.width = st.style.height = '4000px';
    for (const w of [480, 540, 600, 680, 760, 860, 980]) {
      cl.style.width = w + 'px';
      const r = cl.getBoundingClientRect();
      const ww = Math.ceil(Math.max(r.width, cl.scrollWidth)), h = Math.ceil(Math.max(r.height, cl.scrollHeight));
      const D = Math.max(ww, h);
      if (!best || D < best.D) best = { w, ww, h, D };
    }
    cl.style.width = best.w + 'px';
    cl.style.left = Math.round((best.D - best.ww) / 2) + 'px';
    cl.style.top = Math.round((best.D - best.h) / 2) + 'px';
    st.style.width = st.style.height = best.D + 'px';
    st.dataset.d = best.D;
  }
  function rescale(size) {
    document.querySelectorAll('#sq .sqw').forEach(wr => {
      const st = wr.firstElementChild, s = size || wr.clientWidth;
      st.style.transform = `scale(${s / +st.dataset.d})`;
    });
  }
  window.squares = function (print) {
    let host = document.getElementById('sq');
    if (!host) { host = document.createElement('div'); host.id = 'sq'; document.body.append(host); }
    host.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'sqbar';
    if (window.exportPNG) bar.append(button('Скачать PNG-картинки (zip)', '', () => window.exportPNG()));
    bar.append(button('Сохранить PDF', window.exportPNG ? 'ghost' : '', () => window.print()));
    bar.append(button('← Назад к дашборду', 'ghost', window.unsquares));
    host.append(bar);
    document.querySelectorAll('.wrap .card').forEach(c => {
      const wr = document.createElement('div'); wr.className = 'sqw';
      const st = document.createElement('div'); st.className = 'stage';
      const cl = c.cloneNode(true); cl.classList.remove('wide'); cl.removeAttribute('style');
      st.append(cl); wr.append(st); host.append(wr);
    });
    document.body.classList.add('squares'); window.scrollTo(0, 0);
    host.querySelectorAll('.stage').forEach(fit);
    rescale();
    if (print) setTimeout(() => window.print(), 300);
    return host.querySelectorAll('.stage').length;
  };
  addEventListener('resize', () => { if (document.body.classList.contains('squares')) rescale(); });
  addEventListener('beforeprint', () => { if (document.body.classList.contains('squares')) rescale(1080); });
  addEventListener('afterprint', () => { if (document.body.classList.contains('squares')) rescale(); });
  window.unsquares = function () {
    document.body.classList.remove('squares');
    const host = document.getElementById('sq'); if (host) host.innerHTML = '';
  };
})();
"""


class Dash:
    def __init__(self, S, args):
        self.S = S
        self.args = args
        self.people = S["people"]
        self.names = S["names"]
        self.color = {sid: f"var(--c{min(i, 5)})" for i, sid in enumerate(self.people)}
        self.cards: list[tuple[str, str, bool]] = []
        start, end = S["start"], S["end"]
        self.year_lbl = str(start.year) if start.year == end.year else f"{start.year}–{end.year}"
        self.title = args.title or " + ".join(self.nm(s).lower() for s in self.people[:3])

    def nm(self, sid):
        return self.names.get(sid, sid)

    @staticmethod
    def big(num, unit="", small=False):
        """Крупное число; размер подбирается по длине, чтобы не вылезать за карточку."""
        n = len(str(num).replace("\u202f", " "))
        room = 58 if unit else 92
        size = min(17 if small else 25, room / max(n * 0.6, 1))
        u = f'<span class="unit">{unit}</span>' if unit else ""
        return f'<div class="big"><span class="num" style="font-size:{size:.1f}cqi">{num}</span>{u}</div>'

    def sw(self, sid):
        return f'<span class="sw" style="--c:{self.color[sid]}"></span>'

    def card(self, body, wide=False):
        self.cards.append(body)
        self.cards[-1] = (body, wide)

    # ── примитивы ──
    def legend(self, items):
        out = []
        for cls, style, text in items:
            out.append(f'<li><span class="sw {cls}" style="{style}"></span>{text}</li>')
        return '<ul class="legend">' + "".join(out) + "</ul>"

    def split_bar(self, values: dict, unit=("", "", "")):
        tot = sum(values.values()) or 1
        segs = "".join(
            f'<span style="--c:{self.color[s]};flex:{max(v, 0.0001)}" '
            f'data-tip="{esc(self.nm(s))}: {fmt(v)} {unit[0] and plural(v, unit)} · {v / tot * 100:.0f}%"></span>'
            for s, v in values.items() if v)
        return f'<div class="split">{segs}</div>'

    def vs_table(self, rows, head=None):
        """rows: (label, {sid: value}, formatter, higher_is_winner)"""
        ths = "".join(f'<th class="p">{self.sw(s)} {esc(self.nm(s))}</th>' for s in self.people)
        body = []
        for label, vals, f, hi in rows:
            mx = max([v for v in vals.values() if v is not None] or [0]) or 1
            best = None
            if hi is not None and len([v for v in vals.values() if v]) >= 1:
                cand = [(v, s) for s, v in vals.items() if v is not None]
                if cand:
                    best = (max if hi else min)(cand)[1]
                    if sum(1 for v, _ in cand if v == (max if hi else min)(cand)[0]) > 1:
                        best = None
            tds = []
            for s in self.people:
                v = vals.get(s)
                if v is None:
                    tds.append('<td class="v">—</td>')
                    continue
                w = max(2, v / mx * 100) if mx else 0
                tds.append(f'<td class="v{" w" if s == best else ""}">{f(v)}'
                           f'<span class="mb" style="--c:{self.color[s]};width:{w:.0f}%"></span></td>')
            body.append(f"<tr><td>{label}</td>{''.join(tds)}</tr>")
        return f'<table class="vs"><thead><tr><th>{head or ""}</th>{ths}</tr></thead><tbody>{"".join(body)}</tbody></table>'

    def word_list(self, items, per_person: dict | None = None, n=10, mx=None):
        """items: [(word, count)]; per_person: word -> {sid: count}"""
        if not items:
            return '<p class="note">пусто</p>'
        mx = mx or max(c for _, c in items[:n]) or 1
        lis = []
        for w, c in items[:n]:
            if per_person:
                pc = per_person.get(w, {})
                bar = "".join(
                    f'<i style="--c:{self.color[s]};width:{pc.get(s, 0) / mx * 100:.1f}%"></i>'
                    for s in self.people if pc.get(s, 0))
                tip = "\n".join(f"{self.nm(s)}: {fmt(pc.get(s, 0))}" for s in self.people)
            else:
                bar = f'<i style="--c:var(--ink2);width:{c / mx * 100:.1f}%"></i>'
                tip = f"{w}: {fmt(c)}"
            lis.append(f'<li data-tip="{esc(w)}\n{esc(tip)}"><span class="w">{esc(w)}</span>'
                       f'<span class="c">{fmt(c)}</span><span class="mb">{bar}</span></li>')
        return '<ol class="wl">' + "".join(lis) + "</ol>"

    def person_lists(self, counters: dict, n=8, fmt_word=lambda w: w):
        cols = []
        mx = max([c.most_common(1)[0][1] for c in counters.values() if c] or [1])
        for s in self.people:
            items = [(fmt_word(w), c) for w, c in counters[s].most_common(n)]
            lis = []
            for w, c in items:
                lis.append(f'<li data-tip="{esc(self.nm(s))} · {esc(w)}: {fmt(c)}"><span class="w">{esc(w)}</span>'
                           f'<span class="c">{fmt(c)}</span><span class="mb"><i style="--c:{self.color[s]};'
                           f'width:{c / mx * 100:.1f}%"></i></span></li>')
            body = '<ol class="wl">' + "".join(lis) + "</ol>" if lis else '<p class="note">ни разу</p>'
            cols.append(f'<div><p class="ph">{self.sw(s)}{esc(self.nm(s))}</p>{body}</div>')
        return '<div class="cols">' + "".join(cols) + "</div>"

    def day_grid(self, color_of, tip_of):
        S = self.S
        start, end = S["start"], S["end"]
        multi = start.year != end.year
        rows = []
        y, mth = start.year, start.month
        while (y, mth) <= (end.year, end.month):
            cells = []
            for dd in range(1, 32):
                try:
                    d = date(y, mth, dd)
                except ValueError:
                    break
                if d < start or d > end:
                    cells.append('<i class="dot x"></i>')
                    continue
                cls, style = color_of(d)
                cells.append(f'<i class="dot {cls}" style="{style}" data-tip="{esc(tip_of(d))}"></i>')
            lbl = MON[mth - 1] + (f" {str(y)[2:]}" if multi else "")
            rows.append(f'<span class="ml">{lbl}</span><div class="dots">{"".join(cells)}</div>')
            mth += 1
            if mth > 12:
                y, mth = y + 1, 1
        return '<div class="dg">' + "".join(rows) + "</div>"

    def day_tip(self, d):
        D = self.S["by_day"][d]
        lines = [f"{fdate(d, True)}, {WEEKDAYS_FULL[d.weekday()]}"]
        if not D["first"]:
            lines.append("тишина")
            return "\n".join(lines)
        lines.append(f"первым: {self.nm(D['first'])} в {D['first_dt']:%H:%M}")
        for s in self.people:
            lines.append(f"{self.nm(s)}: {D['cnt'][s]} сообщ. · {D['words'][s]} слов")
        return "\n".join(lines)

    # ── карточки ──
    def build(self):
        S, P, people, nm = self.S, self.S["pp"], self.people, self.nm
        a = people[0]
        b = people[1] if len(people) > 1 else people[0]
        two = len(people) > 1
        start, end = S["start"], S["end"]

        # 1. обложка
        days_active = S["days_total"] - len(S["silent"])
        per_day = S["total"] / max(S["days_total"], 1)
        self.card(f"""
<p class="kicker">итоги {self.year_lbl}</p>
{self.big(fmt(S['total']))}
<h2>{plural(S['total'], ('сообщение', 'сообщения', 'сообщений'))} друг другу</h2>
{self.split_bar({s: P[s]['msgs'] for s in people}, ('сообщение', 'сообщения', 'сообщений'))}
{self.legend([('', f'--c:{self.color[s]}', f"{fmt(P[s]['msgs'])} — {esc(nm(s))}") for s in people])}
<div class="foot sm">{fdate(start, True)} — {fdate(end, True)} · {fmt(per_day)} в день в среднем ·
{fmt(S['total_fwd'])} {plural(S['total_fwd'], ('репост', 'репоста', 'репостов'))} не в счёт</div>
""")

        # 2. кто писал первым — точки
        silent = len(S["silent"])

        def first_color(d):
            f = S["by_day"][d]["first"]
            return ("e", "") if not f else ("", f"--c:{self.color[f]}")

        leg = [("", f"--c:{self.color[s]}",
                f"{S['first_cnt'][s]} {plural(S['first_cnt'][s], ('день', 'дня', 'дней'))} первым — {esc(nm(s))}")
               for s in people]
        leg.append(("e", "", f"{silent} {plural(silent, ('день', 'дня', 'дней'))} тишины"))
        self.card(f"""
{self.big(days_active, f"{plural(days_active, ('день', 'дня', 'дней'))}<br>из {S['days_total']}")}
{self.day_grid(first_color, self.day_tip)}
{self.legend(leg)}
<div class="foot">кто написал первым каждый день</div>
<p class="note">День начинается в {self.args.day_start:02d}:00 — ночные переписки засчитываются вчерашнему дню.</p>
""")

        # 3. кто писал больше каждый день
        def win_color(d):
            w = S["by_day"][d]["winner"]
            if not w:
                return "e", ""
            if w == "tie":
                return "t", ""
            return "", f"--c:{self.color[w]}"

        wl = [("", f"--c:{self.color[s]}",
               f"{S['win_cnt'][s]} {plural(S['win_cnt'][s], ('день', 'дня', 'дней'))} больше пишет {esc(nm(s))}")
              for s in people]
        if S["win_cnt"]["tie"]:
            wl.append(("t", "", f"{S['win_cnt']['tie']} — ничья"))
        lead = max(people, key=lambda s: S["win_cnt"][s])
        metric_lbl = "по словам" if self.args.daily_metric == "words" else "по сообщениям"
        self.card(f"""
{self.big(S['win_cnt'][lead], f"{plural(S['win_cnt'][lead], ('день', 'дня', 'дней'))}<br>лидер — {esc(nm(lead))}", True)}
{self.day_grid(win_color, self.day_tip)}
{self.legend(wl)}
<div class="foot">кто больше писал каждый день</div>
<p class="note">Сравнение {metric_lbl}. Наведи на точку — там всё по дню. Полная таблица по дням — внизу страницы.</p>
""")

        # 4. кто болтливее
        rows = [
            ("сообщений", {s: P[s]["msgs"] for s in people}, fmt, True),
            ("слов", {s: P[s]["words"] for s in people}, fmt, True),
            ("символов", {s: P[s]["chars"] for s in people}, fmt, True),
            ("слов в сообщении", {s: P[s]["words"] / max(P[s]["text_msgs"], 1) for s in people},
             lambda v: f"{v:.1f}".replace(".", ","), True),
            ("сообщений подряд (в среднем)",
             {s: statistics.mean(S["turn_len"][s]) if S["turn_len"][s] else 0 for s in people},
             lambda v: f"{v:.1f}".replace(".", ","), True),
            ("уникальных слов", {s: len(S["all_words_by"][s]) for s in people}, fmt, True),
            ("ответов (reply)", {s: P[s]["replies"] for s in people}, fmt, True),
            ("отредактировано", {s: P[s]["edited"] for s in people}, fmt, True),
            ("репостов", {s: P[s]["fwd"] for s in people}, fmt, True),
        ]
        tw = sum(P[s]["words"] for s in people)
        self.card(f"""
<p class="kicker">болтовня</p>
{self.big(fmt(tw), f"{plural(tw, ('слово', 'слова', 'слов'))}", True)}
{self.vs_table(rows)}
<p class="note">Это примерно {fmt(round(tw / 250))} {plural(round(tw / 250), ('страница', 'страницы', 'страниц'))} книги. «Подряд» — сколько сообщений человек отправляет, пока другой не ответит.</p>
""")

        # 5. месяцы
        mkeys = sorted(S["months"])
        mmax = max((v for k in mkeys for v in S["months"][k].values()), default=1)
        groups, axis = [], []
        top_m = max(mkeys, key=lambda k: sum(S["months"][k].values()))
        for k in mkeys:
            bars = []
            for s in people:
                v = S["months"][k][s]
                lbl = f'<span class="lbl">{fmt(v)}</span>' if k == top_m and v == max(S["months"][k].values()) else ""
                bars.append(f'<span class="b" style="--c:{self.color[s]};height:{v / mmax * 100:.1f}%" '
                            f'data-tip="{MONTHS[k[1] - 1]} {k[0]}\n{esc(nm(s))}: {fmt(v)}">{lbl}</span>')
            groups.append(f'<div class="g">{"".join(bars)}</div>')
            axis.append(f"<span>{MON[k[1] - 1]}</span>")
        tm_total = sum(S["months"][top_m].values())
        self.card(f"""
<p class="kicker">по месяцам</p>
<h2>самый болтливый месяц — {MONTHS[top_m[1] - 1]}: {fmt(tm_total)}</h2>
{self.legend([('', f'--c:{self.color[s]}', esc(nm(s))) for s in people]).replace('class="legend"', 'class="legend" style="display:flex;gap:22px;margin:0 0 6px"')}
<div class="bars">{''.join(groups)}</div>
<div class="axis">{''.join(axis)}</div>
""")

        # 6. час-пик
        tot_h = [sum(S["hours"][s][h] for s in people) for h in range(24)]
        peak = max(range(24), key=lambda h: tot_h[h])
        hmax = max(tot_h) or 1
        cols, axis = [], []
        for h in range(24):
            segs = "".join(
                f'<span class="s" style="--c:{self.color[s]};height:{S["hours"][s][h] / hmax * 100:.2f}%"></span>'
                for s in people if S["hours"][s][h])
            tip = f"{h:02d}:00–{h:02d}:59\n" + "\n".join(f"{nm(s)}: {fmt(S['hours'][s][h])}" for s in people)
            lbl = f'<span class="lbl">{fmt(tot_h[h])}</span>' if h == peak else ""
            cols.append(f'<div class="g{" pk" if h == peak else ""}" data-tip="{esc(tip)}"><div class="stack">{segs}</div>{lbl}</div>')
            axis.append(f"<span>{h if h % 3 == 0 else ''}</span>")
        heat = S["heat"]
        hm_max = max(max(r) for r in heat) or 1
        hm = ['<span></span>'] + [f'<span class="hl">{h if h % 3 == 0 else ""}</span>' for h in range(24)]
        for wd in range(7):
            hm.append(f'<span class="cl">{WEEKDAYS[wd]}</span>')
            for h in range(24):
                v = heat[wd][h]
                p = 3 if v == 0 else 10 + v / hm_max * 90
                hm.append(f'<span class="cell" style="--p:{p:.0f}%" data-tip="{WEEKDAYS_FULL[wd]}, {h:02d}:00\n{fmt(v)} сообщ."></span>')
        wd_tot = [sum(S["weekday"][s][i] for s in people) for i in range(7)]
        top_wd = max(range(7), key=lambda i: wd_tot[i])
        night = sum(P[s]["night"] for s in people)
        owl = max(people, key=lambda s: P[s]["night"])
        self.card(f"""
<p class="kicker">час-пик</p>
{self.big(f"{peak:02d}:00")}
<h2>чаще всего пишем с {peak:02d} до {(peak + 1) % 24:02d}, а самый активный день недели — {WEEKDAYS_FULL[top_wd]}</h2>
<div class="bars peak">{''.join(cols)}</div>
<div class="axis">{''.join(axis)}</div>
<p class="kicker" style="margin-top:26px">день недели × час</p>
<div class="hm">{''.join(hm)}</div>
<div class="foot sm">{fmt(night)} {plural(night, ('сообщение', 'сообщения', 'сообщений'))} между 00:00 и 05:00 — главная сова: {esc(nm(owl))} ({fmt(P[owl]['night'])})</div>
""", wide=True)

        # 7. любовь
        love = sum(P[s]["love_words"] for s in people)
        love_msgs = sum(P[s]["love_msgs"] for s in people)
        hearts = sum(P[s]["hearts"] for s in people)
        top_love_day = S["love_days"].most_common(1)
        fl = sorted(S["first_love"].items(), key=lambda kv: kv[1])
        fl_txt = ""
        if fl:
            fl_txt = f"Первое «люблю» в году: {esc(nm(fl[0][0]))}, {fdate(fl[0][1].date())} в {fl[0][1]:%H:%M}. "
        if top_love_day:
            d, c = top_love_day[0]
            fl_txt += f"Самый влюблённый день — {fdate(d)}: {c} {plural(c, ('признание', 'признания', 'признаний'))}."
        self.card(f"""
<p class="kicker">признания в любви</p>
{self.big(fmt(love), f"раз<br>«люблю»")}
{self.split_bar({s: P[s]['love_words'] for s in people})}
{self.legend([('', f'--c:{self.color[s]}', f"{fmt(P[s]['love_words'])} — {esc(nm(s))}") for s in people])}
{self.vs_table([
    ("сообщений с признанием", {s: P[s]['love_msgs'] for s in people}, fmt, True),
    ("сердечек ❤", {s: P[s]['hearts'] for s in people}, fmt, True),
    ("«целую»", {s: S['ritual_by'][s]['целую'] for s in people}, fmt, True),
    ("«обнимаю»", {s: S['ritual_by'][s]['обнимаю'] for s in people}, fmt, True),
    ("«скучаю»", {s: S['ritual_by'][s]['скучаю'] for s in people}, fmt, True),
])}
<p class="note">{fl_txt} Всего {fmt(love_msgs)} {plural(love_msgs, ('сообщение', 'сообщения', 'сообщений'))} с признанием и {fmt(hearts)} {plural(hearts, ('сердечко', 'сердечка', 'сердечек'))}. Не засчитаны: неоднозначных {fmt(sum(P[s]['love_ambiguous'] for s in people))}, с отрицанием {fmt(sum(P[s]['love_negated'] for s in people))}, «люблю» не о собеседнике {fmt(sum(P[s]['love_other'] for s in people))}.</p>
""")

        # 7б. языки — только если заметных языков хотя бы два (в русской переписке карточки нет)
        LS = S["lang"]
        if LS["multi"]:
            per = LS["per"]
            pc = lambda v: f"{v:.0f}%"  # noqa: E731
            share_rows = [(esc(lang_name(l)), {s: per[s]["share"].get(l, 0.0) for s in people}, pc, None) for l in LS["sig"]]
            love_rows = [(f"«люблю» — {esc(lang_name(l))}", {s: per[s]["love"][l] for s in people}, fmt, True)
                         for l, _ in LS["love"].most_common(8)]
            main_txt = ", ".join(f"{esc(lang_name(l))} {sh:.0f}%" for l, n, sh in LS["rows"][:4])
            forms = "; ".join(f"«{esc(f)}» — {c}" for (l, f), c in LS["love_forms"][:6])
            self.card(f"""
<p class="kicker">языки переписки</p>
{self.big(str(len(LS['sig'])), plural(len(LS['sig']), ('язык', 'языка', 'языков')))}
<p class="note">Чаще всего: {main_txt}.</p>
{self.vs_table(share_rows, 'доля сообщений')}
{self.vs_table(love_rows + [
    ("смешанных сообщений (два языка сразу)", {s: per[s]['mixed'] for s in people}, fmt, None),
    ("переключений языка", {s: per[s]['switches'] for s in people}, fmt, None),
], 'признания и смешение')}
<p class="note">Язык определяется у каждого сообщения по частотным словарям и буквам (ў, қ, ğ, ß, ñ…); узбекский —
и латиницей, и кириллицей, с апострофами и без. Без языка — {fmt(LS['und'])} {plural(LS['und'], ('сообщение', 'сообщения', 'сообщений'))}
(эмодзи, «ok», «ахах»). {('Как признавались: ' + forms + '.') if forms else ''}</p>
""")

        # 8. милые слова
        cute_tot = Counter()
        cute_pp = defaultdict(dict)
        for s in people:
            for w, c in S["cute_by"][s].items():
                cute_tot[w] += c
                cute_pp[w][s] = c
        ct = sum(cute_tot.values())
        top_cute = cute_tot.most_common(1)
        self.card(f"""
<p class="kicker">милые слова</p>
{self.big(fmt(ct), f"{plural(ct, ('нежность', 'нежности', 'нежностей'))}", True)}
<h2>{'главное — «' + esc(top_cute[0][0]) + '»' if top_cute else 'пока без нежностей'}</h2>
{self.word_list(cute_tot.most_common(), cute_pp, n=10)}
<p class="note">Все формы считаются вместе: «котик», «котёнок», «котя», «кис» → котик. Цвета — кто сколько раз сказал.</p>
""")

        # 9. смех
        lt = sum(P[s]["laugh_msgs"] for s in people)
        ll = S["longest_laugh"]
        ll_txt = (f"Самый длинный смех: «{esc(ll[0])}» ({len(ll[0])} букв) — {esc(nm(ll[1]))}, {fdate(ll[2].date())}."
                  if ll[1] else "")
        self.card(f"""
<p class="kicker">ахахах</p>
{self.big(fmt(lt), f"раз<br>смеялись")}
{self.split_bar({s: P[s]['laugh_msgs'] for s in people})}
{self.legend([('', f'--c:{self.color[s]}', f"{fmt(P[s]['laugh_msgs'])} — {esc(nm(s))} ({P[s]['laugh_msgs'] / max(P[s]['msgs'], 1) * 100:.0f}% сообщений)") for s in people])}
<p class="note">Считаются «ахах», «хаха», «хехе», «пхах», «лол», «ору», «ржу» и 😂🤣. {ll_txt}
Скобочек «)» — {fmt(sum(P[s]['smiles'] for s in people))}, грустных «((» — {fmt(sum(P[s]['sad'] for s in people))}.</p>
""")

        # 10. вопросы
        qt = sum(P[s]["questions"] for s in people)
        qtop = [(q, c) for q, c in S["question_msgs"].most_common(8) if c >= 2]
        self.card(f"""
<p class="kicker">почемучки</p>
{self.big(fmt(qt), f"{plural(qt, ('вопрос', 'вопроса', 'вопросов'))}")}
{self.split_bar({s: P[s]['questions'] for s in people})}
{self.legend([('', f'--c:{self.color[s]}', f"{fmt(P[s]['questions'])} — {esc(nm(s))}") for s in people])}
<p class="kicker" style="margin-top:18px">самые частые вопросы</p>
{self.word_list(qtop, n=8)}
""")

        # 11. топ слов
        tot_words = Counter()
        wpp = defaultdict(dict)
        for s in people:
            for w, c in S["words_by"][s].items():
                tot_words[w] += c
                wpp[w][s] = c
        top_word = tot_words.most_common(1)
        ign_note = ""
        if self.args.ignore_words:
            ign_note = " Дополнительно скрыты: " + ", ".join(esc(w) for w in self.args.ignore_words[:20]) + "."
        self.card(f"""
<p class="kicker">слово года</p>
{self.big(esc(top_word[0][0]) if top_word else '—')}
<h2>{fmt(top_word[0][1]) if top_word else 0} раз за год</h2>
{self.word_list(tot_words.most_common(), wpp, n=self.args.top)}
<p class="note">Без предлогов, местоимений, «ну/вот/типа» и прочих служебных слов.{ign_note}</p>
""")

        # 12. у каждого свои слова + общие
        common = S["common"].most_common(10)
        sig_html = ""
        if two:
            sig_cols = []
            for s in people:
                sg = S["signature"][s]
                items = ", ".join(f"<b>{esc(w)}</b> {c}" for w, c in sg) or "—"
                sig_cols.append(f'<div><p class="ph">{self.sw(s)}только {esc(nm(s))}</p><p style="margin:0;font-size:15px;line-height:1.6">{items}</p></div>')
            sig_html = f'<p class="kicker" style="margin-top:22px">словечки, которые говорит почти только один</p><div class="cols">{"".join(sig_cols)}</div>'
        self.card(f"""
<p class="kicker">словарь</p>
<h2>{'общее слово — «' + esc(common[0][0]) + '»' if common else 'топ слов каждого'}</h2>
{self.person_lists(S['words_by'], n=8)}
{('<p class="kicker" style="margin-top:22px">общеупотребляемое — что часто говорят оба</p>' + self.word_list(common, wpp, n=8)) if common else ''}
{sig_html}
""")

        # 13. слова-паразиты
        ft = sum(P[s]["fillers"] for s in people)
        champion = max(people, key=lambda s: P[s]["fillers"] / max(P[s]["words"], 1))
        self.card(f"""
<p class="kicker">слова-паразиты</p>
{self.big(fmt(ft), f"{plural(ft, ('паразит', 'паразита', 'паразитов'))}", True)}
<h2>чаще всех — {esc(nm(champion))}: {fmt(P[champion]['fillers'] / max(P[champion]['words'], 1) * 100)} на 100 слов</h2>
{self.person_lists(S['filler_by'], n=8)}
<p class="note">Список паразитов можно заменить своим через <span class="mono">--fillers</span>.</p>
""")

        # 14. фразочки
        rep_cols = []
        for s in people:
            items = [(w, c) for w, c in S["repeat_msgs"][s].most_common(7) if c >= 2]
            lis = "".join(f'<li><span class="w">«{esc(w)}»</span><span class="c">{c}</span></li>' for w, c in items)
            rep_cols.append(f'<div><p class="ph">{self.sw(s)}{esc(nm(s))}</p><ol class="wl">{lis or "<li>—</li>"}</ol></div>')
        self.card(f"""
<p class="kicker">фразочки</p>
<h2>{'«' + esc(S['phrases'][0][0]) + '» — ' + fmt(S['phrases'][0][1]) + ' раз' if S['phrases'] else 'фразочки'}</h2>
{self.word_list(S['phrases'], S['phrase_by'], n=self.args.top)}
<p class="kicker" style="margin-top:22px">любимые сообщения целиком</p>
<div class="cols">{''.join(rep_cols)}</div>
""")

        # 15. эмодзи
        e_tot = sum(P[s]["emoji"] for s in people)
        e_cols = []
        for s in people:
            top = S["emoji_by"][s].most_common(10)
            e_cols.append(f'<div><p class="ph">{self.sw(s)}{esc(nm(s))} · {fmt(P[s]["emoji"])}</p>'
                          f'<div class="emo">' + "".join(f'<span data-tip="{esc(e)} × {c}">{esc(e)}</span>' for e, c in top)
                          + "</div></div>")
        st_cols = []
        for s in people:
            top = S["sticker_by"][s].most_common(8)
            if top:
                st_cols.append(f'<div><p class="ph">{self.sw(s)}стикеры {esc(nm(s))} · {fmt(P[s]["media_sticker"])}</p>'
                               f'<div class="emo">' + "".join(f'<span data-tip="стикер {esc(e)} × {c}">{esc(e)}</span>' for e, c in top)
                               + "</div></div>")
        self.card(f"""
<p class="kicker">эмодзи</p>
{self.big(fmt(e_tot), f"эмодзи", True)}
<div class="cols">{''.join(e_cols)}</div>
{('<p class="kicker" style="margin-top:20px">любимые стикеры (по эмодзи стикера)</p><div class="cols">' + ''.join(st_cols) + '</div>') if st_cols else ''}
""")

        # 16. медиа
        def mt(key):
            return {s: P[s][key] for s in people}

        def tile(n, label, sub):
            return f'<div class="tile"><span class="tn">{n}</span><span class="tl">{label}</span><span class="ts">{sub}</span></div>'

        def by(key, f=fmt):
            return " · ".join(f"{esc(nm(s))} {f(P[s][key])}" for s in people)

        voice_dur = sum(P[s]["dur_voice_message"] for s in people)
        circ_dur = sum(P[s]["dur_video_message"] for s in people)
        calls = S["calls"]
        tiles = [
            tile(fmt(sum(mt("media_photo").values())), "фото", by("media_photo")),
            tile(fmt(sum(mt("media_video_file").values())), "видео", by("media_video_file")),
            tile(fmt(sum(mt("media_voice_message").values())), "голосовых", f"{fmt_dur(voice_dur)} · " + by("media_voice_message")),
            tile(fmt(sum(mt("media_video_message").values())), "кружочков", f"{fmt_dur(circ_dur)} · " + by("media_video_message")),
            tile(fmt(sum(mt("media_sticker").values())), "стикеров", by("media_sticker")),
            tile(fmt(sum(mt("media_animation").values())), "гифок", by("media_animation")),
            tile(fmt(sum(mt("links").values())), "ссылок", by("links")),
            tile(fmt(S["total_fwd"]), "репостов", by("fwd") + " · не входят в статистику"),
            tile(fmt(sum(mt("media_audio_file").values())), "музыки", by("media_audio_file")),
            tile(fmt(sum(mt("media_file").values())), "файлов", by("media_file")),
        ]
        core = {"фото", "голосовых", "кружочков", "стикеров", "репостов"}
        tiles = [t for t in tiles if not t.startswith('<div class="tile"><span class="tn">0<') or
                 any(f'class="tl">{c}<' in t for c in core)]
        if calls["count"]:
            tiles.append(tile(fmt(calls["count"]), "звонков", f"{fmt_dur(calls['dur'])} разговоров · пропущено {calls['missed']}"))
        loc = sum(mt("media_location").values())
        if loc:
            tiles.append(tile(fmt(loc), "геопозиций", by("media_location")))
        self.card(f"""
<p class="kicker">кроме слов</p>
<h2>фоточки, кружочки и голосовые</h2>
<div class="tiles">{''.join(tiles)}</div>
""", wide=True)

        # 17. грамотность
        G = S["grammar"]
        smart = max(people, key=lambda s: G[s]["score"])
        # ошибки по языкам — если у кого-то хотя бы два языка по 100+ слов
        gram_langs = sorted({l for s in people for l in G[s]["by_lang"]}, key=LANG_LIST.index)
        gram_langs = gram_langs if len(gram_langs) >= 2 else []
        score_html = "".join(
            f'<div><div class="who">{self.sw(s)}{esc(nm(s))}</div><div class="sn">{G[s]["score"]}</div>'
            f'<div class="meta">из 100</div></div>' for s in people)
        self.card(f"""
<p class="kicker">кто грамотнее</p>
<h2>{'победа: ' + esc(nm(smart)) if two and len({G[s]['score'] for s in people}) > 1 else 'грамотность'}</h2>
<div class="score">{score_html}</div>
{self.vs_table([
    ("ошибок на 100 слов", {s: G[s]['err_rate'] for s in people}, lambda v: f"{v:.2f}".replace('.', ','), False),
    *([("— на других языках", {s: G[s]['intl_errors'] / max(G[s]['words'], 1) * 100 for s in people}, lambda v: f"{v:.2f}".replace('.', ','), False)]
      if any(G[s]['intl_errors'] for s in people) else []),
    *[(f"— {esc(LANG_IN.get(l, l))}", {s: G[s]['by_lang'][l]['rate'] if l in G[s]['by_lang'] else None for s in people},
       lambda v: f"{v:.2f}".replace('.', ','), False) for l in gram_langs],
    ("сленга на 100 слов (щас, чо, норм…)", {s: G[s]['slang_rate'] for s in people}, lambda v: f"{v:.1f}".replace('.', ','), False),
    ("начинает с большой буквы", {s: G[s]['cap'] * 100 for s in people}, lambda v: f"{v:.0f}%", True),
    ("запятая перед «что/если/но…»", {s: G[s]['comma'] * 100 for s in people}, lambda v: f"{v:.0f}%", True),
    ("пишет «ё»", {s: G[s]['yo'] for s in people}, fmt, True),
])}
<p class="note">Это эвристика, а не диктант: ищет частые ошибки («извени», «вообщем», «незнаю», «что то» без дефиса,
«хочеш» без ь; «definately», «vieleicht», «propio», «raxmat» и «xozir» вместо «rahmat» и «hozir»), сленг, заглавные буквы
и запятые перед союзами. Каждое слово проверяется словарём своего языка. 40% — ошибки, 25% — запятые, 20% — заглавные, 15% — сленг.</p>
""")

        # 18. милота
        cute_lead = max(people, key=lambda s: P[s]["cute_score"])
        score_html = "".join(
            f'<div><div class="who">{self.sw(s)}{esc(nm(s))}</div><div class="sn">{P[s]["cute_score"]:.0f}</div>'
            f'<div class="meta">очков милоты на 100 сообщений</div></div>' for s in people)
        self.card(f"""
<p class="kicker">кто милее</p>
<h2>{'нежнее всех — ' + esc(nm(cute_lead)) if two else 'милота'}</h2>
<div class="score">{score_html}</div>
{self.vs_table([
    ("милых слов", {s: P[s]['cute'] for s in people}, fmt, True),
    ("«люблю»", {s: P[s]['love_words'] for s in people}, fmt, True),
    ("сердечек и 😘🥰", {s: P[s]['hearts'] for s in people}, fmt, True),
    ("скобочек )", {s: P[s]['smiles'] for s in people}, fmt, True),
    ("«мы/наш» на 100 слов", {s: P[s]['we'] / max(P[s]['words'], 1) * 100 for s in people}, lambda v: f"{v:.2f}".replace('.', ','), True),
])}
<p class="note">Очки: милое слово ×2, «люблю» ×3, сердечко ×2, «целую/обнимаю/скучаю» ×2, скобочка ×0,5 — в пересчёте на 100 сообщений, чтобы не выигрывал просто тот, кто больше пишет.</p>
""")

        # 19. скорость ответа и разговоры
        def med(lst):
            return statistics.median(lst) if lst else None

        rt = {s: med(S["reply_times"][s]) for s in people}
        fast5 = {s: (sum(1 for x in S["reply_times"][s] if x <= 300) / len(S["reply_times"][s]) * 100)
                 if S["reply_times"][s] else None for s in people}
        fastest = min((s for s in people if rt[s] is not None), key=lambda s: rt[s], default=a)
        lc, bc = S["longest_conv"], S["biggest_conv"]
        conv_txt = ""
        if bc:
            conv_txt = (f"Самая большая переписка: {fdate(bc[0].date())}, {fmt(bc[3])} "
                        f"{plural(bc[3], ('сообщение', 'сообщения', 'сообщений'))} за {fmt_dur((bc[1] - bc[0]).total_seconds())} без пауз длиннее {self.args.gap_minutes} мин.")
        self.card(f"""
<p class="kicker">скорость ответа</p>
{self.big(fmt_dur(rt[fastest]) if rt[fastest] is not None else '—', small=True)}
<h2>быстрее всех отвечает {esc(nm(fastest))} (медиана)</h2>
{self.vs_table([
    ("медиана ответа", {s: rt[s] for s in people}, lambda v: fmt_dur(v), False),
    ("ответы быстрее 5 минут", fast5, lambda v: f"{v:.0f}%", True),
    ("начинает разговор", {s: S['conv_start'][s] for s in people}, fmt, True),
])}
<p class="note">Разговор — сообщения без пауз дольше {self.args.gap_minutes} минут; всего {fmt(len(S['convs']))}. {conv_txt}</p>
""")

        # 20. рекорды
        streak, srange = S["best_streak"]
        gap, g1, g2 = S["longest_gap"]
        busy = max(S["by_day"].items(), key=lambda kv: sum(kv[1]["cnt"].values()))
        busy_n = sum(busy[1]["cnt"].values())
        lm = S["longest_msg"]
        fm = S["first_msg"]
        recs = [
            tile(f"{streak}", f"{plural(streak, ('день', 'дня', 'дней'))} подряд на связи",
                 f"{fdate(srange[0])} — {fdate(srange[1])}" if srange else ""),
            tile(fmt_dur(gap.total_seconds()), "самая долгая тишина",
                 f"{g1:%d.%m %H:%M} → {g2:%d.%m %H:%M}" if g1 else ""),
            tile(fmt(busy_n), "сообщений за один день", f"{fdate(busy[0])}, {WEEKDAYS_FULL[busy[0].weekday()]}"),
            tile(fmt(lm[0]) if lm else "0", "слов в самом длинном сообщении",
                 f"{esc(nm(lm[1]))}, {fdate(lm[2].date())}" if lm else ""),
            tile(fmt(sum(P[s]['caps'] for s in people)), "сообщений КАПСОМ", by("caps")),
            tile(fmt(sum(P[s]['exclaim'] for s in people)), "сообщений с «!»", by("exclaim")),
        ]
        self.card(f"""
<p class="kicker">рекорды</p>
<h2>первое сообщение года: {esc(nm(fm.sid))}, {fdate(fm.dt.date())} в {fm.dt:%H:%M}</h2>
{('<div class="quote" style="--c:' + self.color[fm.sid] + '">' + esc(snippet(fm.text or '[' + (fm.media or 'медиа') + ']')) + '</div>')}
<div class="tiles" style="margin-top:16px">{''.join(recs)}</div>
""")

        # 21. ритуалы
        rit_rows = [(f"«{k}»", {s: S["ritual_by"][s][k] for s in people}, fmt, True) for k in RITUALS]
        gm = sum(S["ritual_by"][s]["доброе утро"] for s in people)
        gn = sum(S["ritual_by"][s]["спокойной ночи"] for s in people)
        self.card(f"""
<p class="kicker">ритуалы</p>
{self.big(fmt(gn), f"раз<br>«спокойной ночи»", True)}
<h2>и {fmt(gm)} раз «доброе утро»</h2>
{self.vs_table(rit_rows)}
""")

        # 22. финал
        final = self.args.final
        self.card(f"""
{self.big(S['days_total'], f"{plural(S['days_total'], ('день', 'дня', 'дней'))}<br>вместе")}
{self.split_bar({s: P[s]['msgs'] for s in people})}
{self.legend([('', f'--c:{self.color[s]}', f"{fmt(P[s]['msgs'])} {plural(P[s]['msgs'], ('сообщение', 'сообщения', 'сообщений'))} — {esc(nm(s))}") for s in people] + [('', '--c:var(--ink)', f"{fmt(love)} раз «люблю»"), ('', '--c:var(--ink)', f"{fmt(lt)} раз смеялись")])}
<div class="foot">{esc(final)}</div>
""")

    def day_table(self):
        S, people, nm = self.S, self.people, self.nm
        heads = "".join(f"<th>{esc(nm(s))}: сообщ.</th><th>{esc(nm(s))}: слов</th>" for s in people)
        rows = []
        for d, D in S["by_day"].items():
            cells = "".join(f"<td>{D['cnt'][s]}</td><td>{D['words'][s]}</td>" for s in people)
            first = f"{esc(nm(D['first']))} {D['first_dt']:%H:%M}" if D["first"] else "тишина"
            w = D["winner"]
            win = "ничья" if w == "tie" else (esc(nm(w)) if w else "—")
            rows.append(f"<tr><td>{d:%d.%m.%Y}</td><td class=\"l\">{WEEKDAYS[d.weekday()]}</td>"
                        f"<td>{sum(D['cnt'].values())}</td>{cells}<td class=\"l\">{first}</td><td class=\"l\">{win}</td></tr>")
        mrows = []
        for k in sorted(S["months"]):
            cells = "".join(f"<td>{S['months'][k][s]}</td>" for s in people)
            mrows.append(f"<tr><td>{MONTHS[k[1] - 1]} {k[0]}</td><td>{sum(S['months'][k].values())}</td>{cells}</tr>")
        mheads = "".join(f"<th>{esc(nm(s))}</th>" for s in people)
        return f"""
<details><summary>Статистика по каждому дню ({len(rows)})</summary>
<div class="tbl"><table><thead><tr><th>дата</th><th>день</th><th>всего</th>{heads}<th>первым</th><th>больше писал(а)</th></tr></thead>
<tbody>{''.join(rows)}</tbody></table></div></details>
<details><summary>Таблица по месяцам</summary>
<div class="tbl"><table><thead><tr><th>месяц</th><th>всего</th>{mheads}</tr></thead><tbody>{''.join(mrows)}</tbody></table></div></details>
"""

    def render(self):
        self.build()
        n = len(self.cards)
        parts = []
        for i, (body, wide) in enumerate(self.cards, 1):
            parts.append(f'<section class="card{" wide" if wide else ""}"><div class="hd"><svg class="q" viewBox="0 0 46 34" aria-hidden="true"><path d="M10 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10A10 10 0 0 1 10 0zm24 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10a10 10 0 0 1 0-20z" fill="currentColor"/></svg>'
                         f'<span class="t">{esc(self.title)}</span><span class="y">{self.year_lbl}</span>'
                         f'<span class="n">{i:02d}/{n:02d}</span></div>{body}</section>')
        S = self.S
        return f"""<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(self.title)} — итоги {self.year_lbl}</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'">
<style>{local_font_css()}{CSS}</style></head>
<body><div id="app"><div class="wrap">
<header class="top"><h1>{esc(self.title)}<br>итоги {self.year_lbl}</h1>
<div><p>{fmt(S['total'])} сообщений с {fdate(S['start'], True)} по {fdate(S['end'], True)}. Репосты ({fmt(S['total_fwd'])}) исключены из статистики.
Наведи на точки и столбики — покажутся подробности.</p>
<div class="actions"><button class="btn" onclick="document.fonts.ready.then(()=>squares(false))">Квадраты для Threads</button></div></div></header>
<main class="grid">{''.join(parts)}</main>
{self.day_table()}
</div></div><div id="tip" role="tooltip"></div><script>{JS}</script></body></html>"""


def local_font_css() -> str:
    """Шрифты встраиваются в отчёт из web/fonts (base64). Без интернета и без Google Fonts:
    если папки нет — используются системные шрифты."""
    import base64
    fonts = Path(__file__).resolve().parent.parent / "web" / "fonts"
    out = []
    for family, file, weight in (("Inter Tight", "inter-cyr.woff2", "400 900"), ("Inter Tight", "inter-lat.woff2", "400 900"),
                                 ("JetBrains Mono", "jbmono-cyr.woff2", "400 800"), ("JetBrains Mono", "jbmono-lat.woff2", "400 800")):
        f = fonts / file
        if f.exists():
            b64 = base64.b64encode(f.read_bytes()).decode()
            out.append(f"@font-face{{font-family:'{family}';font-weight:{weight};font-display:block;src:url(data:font/woff2;base64,{b64}) format('woff2')}}")
    return "".join(out)


def export_squares(html_path: Path, out_dir: Path, scale: float, browser_path: str | None):
    """Каждая карточка → PNG-квадрат (1080 × scale) + один PDF с квадратными страницами."""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("Для --squares нужен Playwright:  pip install playwright  (браузер можно не качать, если стоит "
                 "Google Chrome или Edge). Или открой дашборд и нажми «Квадраты в PDF для Threads».")
    out_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser, errors = None, []
        attempts = [{"executable_path": browser_path}] if browser_path else [{}, {"channel": "chrome"}, {"channel": "msedge"}]
        for opts in attempts:
            try:
                browser = p.chromium.launch(**opts)
                break
            except Exception as e:  # noqa: BLE001 — пробуем следующий браузер
                errors.append(str(e).splitlines()[0])
        if browser is None:
            sys.exit("Не получилось запустить браузер. Выполни  python3 -m playwright install chromium  "
                     "или укажи путь к Chrome через --browser-path.\n" + "\n".join(errors))
        page = browser.new_page(viewport={"width": 1180, "height": 1180}, device_scale_factor=scale,
                                color_scheme="light")
        page.goto(html_path.resolve().as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready.then(() => true)")
        n = page.evaluate("squares(false)")
        page.add_style_tag(content=".sqbar{display:none!important}")
        page.wait_for_timeout(200)
        for i, st in enumerate(page.query_selector_all(".sqw"), 1):
            st.screenshot(path=str(out_dir / f"{i:02d}.png"))
        page.pdf(path=str(out_dir / "itogi.pdf"), width="1080px", height="1080px", print_background=True,
                 prefer_css_page_size=True)
        browser.close()
    side = round(1080 * scale)
    print(f"Квадраты: {n} PNG {side}×{side} и itogi.pdf → {out_dir.resolve()}")


def write_csv(S, path, names):
    people = S["people"]
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["дата", "день недели", "всего"] + [f"{names[s]} сообщ." for s in people]
                   + [f"{names[s]} слов" for s in people] + ["первым", "время первого", "больше писал(а)"])
        for d, D in S["by_day"].items():
            win = D["winner"]
            w.writerow([d.isoformat(), WEEKDAYS[d.weekday()], sum(D["cnt"].values())]
                       + [D["cnt"][s] for s in people] + [D["words"][s] for s in people]
                       + [names.get(D["first"], "") if D["first"] else "тишина",
                          D["first_dt"].strftime("%H:%M") if D["first_dt"] else "",
                          "ничья" if win == "tie" else names.get(win, "") if win else ""])


def print_summary(S):
    P, names = S["pp"], S["names"]
    print(f"Период: {S['start']} — {S['end']} ({S['days_total']} дн.), сообщений: {S['total']}, репостов: {S['total_fwd']}")
    for s in S["people"]:
        p = P[s]
        print(f"  {names[s]}: {p['msgs']} сообщ., {p['words']} слов, первым {S['first_cnt'][s]} дн., "
              f"«люблю» {p['love_words']}, смех {p['laugh_msgs']}, вопросов {p['questions']}, "
              f"грамотность {S['grammar'][s]['score']}/100")
    print(f"  дней тишины: {len(S['silent'])}")
    LS = S.get("lang")
    if LS and LS["rows"]:
        print("  языки: " + ", ".join(f"{lang_name(l)} {sh:.0f}%" for l, n, sh in LS["rows"][:6])
              + (f"; признания: " + ", ".join(f"{lang_name(l)} {n}" for l, n in LS["love"].most_common(6)) if LS["love"] else ""))


def main(argv=None):
    ap = argparse.ArgumentParser(description="Итоги года по экспорту чата Telegram (result.json) → HTML-дашборд.")
    ap.add_argument("export", help="путь к result.json или к папке экспорта")
    ap.add_argument("-o", "--out", default="itogi.html", help="куда сохранить дашборд (по умолчанию itogi.html)")
    ap.add_argument("--csv", help="сохранить статистику по каждому дню в CSV")
    ap.add_argument("--squares", metavar="ПАПКА",
                    help="сохранить каждую карточку квадратом (PNG) и все вместе в PDF — для Threads/Instagram")
    ap.add_argument("--square-scale", type=float, default=2,
                    help="масштаб квадратов: 1 → 1080×1080, 2 → 2160×2160 (по умолчанию 2)")
    ap.add_argument("--browser-path", help="путь к Chrome/Chromium для --squares, если сам не находится")
    ap.add_argument("--year", type=int, help="год (по умолчанию — год последнего сообщения)")
    ap.add_argument("--from", dest="date_from", help="начало периода, ГГГГ-ММ-ДД")
    ap.add_argument("--to", dest="date_to", help="конец периода, ГГГГ-ММ-ДД")
    ap.add_argument("--all", action="store_true", help="вся история чата")
    ap.add_argument("--chat", help="имя чата, если экспортирован весь аккаунт")
    ap.add_argument("--name", action="append", default=[], metavar="БЫЛО=СТАЛО",
                    help="переименовать участника: --name 'Alena Ivanova=алёна' (можно несколько раз)")
    ap.add_argument("--me", help="кто ты (имя или id) — будешь первым и синим, как на карточке")
    ap.add_argument("--title", help="заголовок карточек (по умолчанию «имя + имя»)")
    ap.add_argument("--final", default="я тебя люблю люблю люблю", help="текст последней карточки")
    ap.add_argument("--tz", help="часовой пояс, например Europe/Moscow (по умолчанию — как в экспорте)")
    ap.add_argument("--day-start", type=int, default=5,
                    help="во сколько начинается «день» (по умолчанию 5: переписка в 2 ночи — это ещё вчера)")
    ap.add_argument("--daily-metric", choices=["messages", "words"], default="messages",
                    help="как определять, кто больше писал за день")
    ap.add_argument("--ignore", action="append", default=[], metavar="СЛОВА",
                    help="слова, которые не учитывать в топах, через запятую (можно несколько раз)")
    ap.add_argument("--ignore-file", help="файл со словами для игнора (по одному на строке или через запятую)")
    ap.add_argument("--fillers", help="свой список слов-паразитов через запятую (заменяет встроенный)")
    ap.add_argument("--keep-stopwords", action="store_true", help="не убирать служебные слова из топа")
    ap.add_argument("--top", type=int, default=12, help="сколько строк в топах (по умолчанию 12)")
    ap.add_argument("--gap-minutes", type=int, default=30, help="пауза, после которой начинается новый разговор")
    ap.add_argument("--min-signature", type=int, default=5, help="мин. частота для «словечек» одного человека")
    ap.add_argument("--max-people", type=int, default=6, help="сколько участников показывать (для групп)")
    args = ap.parse_args(argv)

    words = []
    for chunk in args.ignore:
        words += [w.strip() for w in chunk.split(",") if w.strip()]
    if args.ignore_file:
        txt = Path(args.ignore_file).expanduser().read_text(encoding="utf-8")
        words += [w.strip() for w in re.split(r"[,\n]", txt) if w.strip() and not w.strip().startswith("#")]
    args.ignore_words = words
    args.fillers = [f.strip() for f in args.fillers.split(",") if f.strip()] if args.fillers else None
    overrides = {}
    for n in args.name:
        if "=" in n:
            k, v = n.split("=", 1)
            overrides[k.strip()] = v.strip()

    if not RULES:
        print("Нет python/intl_rules.json рядом со скриптом — работают только русские словари "
              "(признания на других языках и язык сообщений не считаются).", file=sys.stderr)
    chat = load_chat(args.export, args.chat)
    msgs, names = parse_messages(chat, args.day_start, overrides, args.tz)
    S = analyze(msgs, names, args)
    print_summary(S)
    out = Dash(S, args).render()
    Path(args.out).write_text(out, encoding="utf-8")
    print(f"Дашборд: {Path(args.out).resolve()}")
    if args.csv:
        write_csv(S, args.csv, S["names"])
        print(f"По дням: {Path(args.csv).resolve()}")
    if args.squares:
        export_squares(Path(args.out), Path(args.squares), args.square_scale, args.browser_path)


if __name__ == "__main__":
    main()
