'use strict';
const APP_VERSION = '2.1.0';
// ═══════════════════════════ Utilities ═══════════════════════════
// Счётчики, форматирование чисел и дат, нормализация текста, детерминированный ГСЧ, контраст цветов.

class Counter extends Map {
  inc(k, n = 1) { this.set(k, (this.get(k) || 0) + n); }
  g(k) { return this.get(k) || 0; }
  most(n) { const a = [...this.entries()].sort((x, y) => y[1] - x[1]); return n == null ? a : a.slice(0, n); }
  total() { let s = 0; for (const v of this.values()) s += v; return s; }
}
const zeros = () => new Proxy({}, { get: (o, k) => (typeof k === 'string' && !(k in o) ? 0 : o[k]) });
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const count = (s, re) => { re.lastIndex = 0; const m = s.match(re); return m ? m.length : 0; };
const DAY = 86400000, HOUR = 3600000;
const sum = a => a.reduce((x, y) => x + y, 0);
// Максимум без Math.max(...a): спред сотен тысяч элементов переполняет стек вызовов.
const maxOf = (a, init = -Infinity) => { let m = init; for (const v of a) if (v > m) m = v; return m; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function plural(n, f) {
  n = Math.abs(Math.trunc(n));
  if (n % 10 === 1 && n % 100 !== 11) return f[0];
  if (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) return f[1];
  return f[2];
}
const DAYS = ['день', 'дня', 'дней'], MSGS = ['сообщение', 'сообщения', 'сообщений'], TIMES = ['раз', 'раза', 'раз'];
const WORDS_F = ['слово', 'слова', 'слов'];
function fmt(n) {
  if (n == null || Number.isNaN(n)) return '—';
  if (!Number.isInteger(n)) {
    if (Math.abs(n) >= 100) return Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u202f');
    return n.toFixed(1).replace('.', ',');
  }
  return n.toLocaleString('ru-RU').replace(/\s/g, '\u202f');
}
const f1 = v => v == null ? '—' : v.toFixed(1).replace('.', ',');
const f2 = v => v == null ? '—' : v.toFixed(2).replace('.', ',');
const pct = v => v == null ? '—' : `${Math.round(v)}%`;
function fmtDur(sec) {
  if (sec == null) return '—';
  sec = Math.round(sec);
  if (sec < 60) return `${sec} сек`;
  let m = Math.floor(sec / 60); const s = sec % 60;
  if (m < 60) return `${m} мин` + (s && m < 10 ? ` ${s} сек` : '');
  let h = Math.floor(m / 60); m %= 60;
  if (h < 48) return `${h} ч` + (m ? ` ${m} мин` : '');
  const d = Math.floor(h / 24); h %= 24;
  return `${d} ${plural(d, DAYS)}` + (h ? ` ${h} ч` : '');
}

// Время хранится как «настенные часы» выбранного часового пояса, записанные в UTC-поля Date.
// День — целое число дней от 1970-01-01 (с учётом начала дня, например 05:00).
const dD = d => new Date(d * DAY);
const dYear = d => dD(d).getUTCFullYear(), dMonth = d => dD(d).getUTCMonth(), dDate = d => dD(d).getUTCDate();
const dWeekday = d => (dD(d).getUTCDay() + 6) % 7;
const dayOf = (y, m, dd) => Math.floor(Date.UTC(y, m, dd) / DAY);
const monthKey = d => dYear(d) * 12 + dMonth(d);
const fdate = (d, year) => `${dDate(d)} ${MON_GEN[dMonth(d)]}` + (year ? ` ${dYear(d)}` : '');
const pad = n => String(n).padStart(2, '0');
const hm = t => { const x = new Date(t); return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`; };
const dm = t => { const x = new Date(t); return `${pad(x.getUTCDate())}.${pad(x.getUTCMonth() + 1)}`; };
const isoDay = d => dD(d).toISOString().slice(0, 10);
const parseIsoDay = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? dayOf(+m[1], +m[2] - 1, +m[3]) : null; };
const mkLabel = k => `${MONTHS[k % 12]} ${Math.floor(k / 12)}`;
const mkShort = k => MON[k % 12];

// ── текст ──
const URL_RE = /https?:\/\/\S+|www\.\S+/giu;
// Слова на любом языке: латиница с диакритикой (ä ö ü ß à è é ì ò ù ç ñ ş ı), кириллица (в том числе узбекские ў қ ғ ҳ).
// Апострофы внутри слова (узбекские oʻ/gʻ — ʻ ʼ ‘ ’ `, английское don't, итальянское t'amo) слово не разрывают.
// Комбинируемые ударения/точки (U+0300–036F) входят в слово, а невидимый селектор эмодзи (❤️ = ❤ + U+FE0F) — нет.
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\u0300-\u036f]*(?:[-'ʻʼ‘’`][\p{L}\p{N}][\p{L}\p{N}\u0300-\u036f]*)*/gu;
// Буква любого алфавита — для границ слов в регулярках словарей (раньше было [а-яa-z]).
const NL = '(?<![\\p{L}\\p{N}\\u0300-\\u036f])', NR = '(?![\\p{L}\\p{N}\\u0300-\\u036f])';
// В исходном (не нормализованном) тексте апостроф бывает любым: oʻ, o‘, o', o` — в шаблоне «'» значит любой из них.
const apos = src => src.replace(/'/g, "['ʻʼ‘’`]");
const SMILE_BRACKET_RE = /(?<![(:;=8xх])\)+|[:;=]-?\)+|\(:/gu;
const SAD_BRACKET_RE = /(?<![):;=8])\({2,}|[:;=]-?\(+/gu;
const EMOJI_RE = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]?(?:\u200D\p{Extended_Pictographic}\u{FE0F}?)*/gu;
const NOT_EMOJI = new Set(['©', '®', '™', '‼', '⁉', 'ℹ', '↔', '↕', '〰', '〽']);
// Смех на разных языках: ахах/хаха (ru), haha/hehe/hihi/ahah (en, de, it), xaxa/ҳаҳа (uz), jaja/jeje (es), mdr/ptdr (fr), kkkk (pt).
const LAUGH_TOKEN_RE = new RegExp('^(?:(?=[ах]*ах)(?=[ах]*ха)[ах]{4,}|(?:х[еэ]){2,}х?|(?:х[иы]){2,}х?|(?:ha|ah){2,}h?|' +
  '(?:he){2,}|(?:hi){2,}h?|(?:xa|ax){2,}x?|(?:ҳа|аҳ){2,}ҳ?|(?:ja|aj){2,}j?|(?:je){3,}|lmfao|rofl|mdr|ptdr|kkkk+|' +
  'лол|lol|lmao|ору|ржу|ржака|ржунимагу|хд|xd|кек|пх[ах]{2,}|пхпх[пх]*|бгг+|гыгы[гы]*|ахах[ах]*|хаха[ха]*|ха{3,}|а{1,}х{2,}[ах]*)$', 'u');
// Нормализация: нижний регистр, «ё» → «е», все виды апострофа (oʻzbek, o‘zbek, o`zbek, don’t) → обычный «'».
const NORM_NEED = /[ё\u0300-\u036f\u02bb\u02bc\u2018\u2019`]/u;
const norm = s => { s = s.toLowerCase(); return NORM_NEED.test(s) ? s.normalize('NFC').replace(/ё/g, 'е').replace(/[ʻʼ‘’`]/g, "'") : s; };
// «люблююю» → «люблю», «ооочень» → «очень», «sooo» → «so»: 3+ одинаковых буквы подряд сжимаются до одной.
// Быстрый путь: регулярка запускается, только если в строке вообще есть три одинаковых символа подряд.
const SQUEEZE_RE = /(\p{L})\1{2,}/gu;
const squeeze = w => {
  for (let i = 2; i < w.length; i++) { const c = w.charCodeAt(i); if (c === w.charCodeAt(i - 1) && c === w.charCodeAt(i - 2)) return w.replace(SQUEEZE_RE, '$1'); }
  return w;
};
const tokens = text => (text.match(WORD_RE) || []).map(norm);
const median = a => { if (!a.length) return null; const s = Float64Array.from(a).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = a => a.length ? sum(a) / a.length : 0;
const snippet = (s, n = 160) => { s = s.split(/\s+/).join(' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
const isUpper = c => c !== c.toLowerCase() && c === c.toUpperCase();
const LETTER = /\p{L}/u;
const emojis = text => (text.match(EMOJI_RE) || []).map(e => e.replace(/\uFE0F/g, '')).filter(e => !NOT_EMOJI.has(e));
const first = s => [...s][0];
// Ячейка CSV: кавычки по необходимости и защита от формул (=, +, -, @ в начале текста исполняются в Excel)
const csvCell = v => { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── детерминированный генератор случайных чисел (для викторины и «случайных воспоминаний») ──
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ── цвет: контраст WCAG ──
function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function luminance(h) { const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function colorDist(a, b) { const x = hexRgb(a), y = hexRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
