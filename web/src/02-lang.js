// ═══════════════════════════ Language detection ═══════════════════════════
// Язык каждого сообщения — по словам из частотных списков (FrequencyWords, MIT; узбекский и русский
// латиницей — свои списки), буквам, которые есть только в одном языке (ў ҳ — узбекский, ә і ң — казахский,
// ı — турецкий, ñ — испанский…), и окончаниям незнакомых слов. Слово, которое есть в нескольких
// языках («no», «da», «men»), делит голос поровну. Короткие сообщения без явного языка («ок», «ахаха», эмодзи)
// получают «und» и в доли языков не входят.

const LANG_LIST = ['ru', 'uz-latn', 'uz-cyrl', 'en', 'de', 'it', 'es', 'fr', 'pt', 'tr', 'kk', 'ru-latn'];
const LANG_NAMES = {
  ru: 'русский', 'ru-latn': 'русский латиницей', 'uz-latn': 'узбекский (латиница)', 'uz-cyrl': 'узбекский (кириллица)',
  en: 'английский', de: 'немецкий', it: 'итальянский', es: 'испанский', fr: 'французский', pt: 'португальский', tr: 'турецкий', kk: 'казахский',
  und: 'без языка',
};
const LANG_IN = {
  ru: 'по-русски', 'ru-latn': 'по-русски латиницей', 'uz-latn': 'по-узбекски (латиницей)', 'uz-cyrl': 'по-узбекски (кириллицей)',
  en: 'по-английски', de: 'по-немецки', it: 'по-итальянски', es: 'по-испански', fr: 'по-французски', pt: 'по-португальски', tr: 'по-турецки', kk: 'по-казахски',
};
const LANG_SHORT = { ru: 'RU', 'ru-latn': 'RU lat', 'uz-latn': 'UZ', 'uz-cyrl': 'ЎЗ', en: 'EN', de: 'DE', it: 'IT', es: 'ES', fr: 'FR', pt: 'PT', tr: 'TR', kk: 'KZ', und: '—' };
// Цвета языков — постоянные, чтобы «английский» был одного цвета на всех кадрах.
const LANG_COLORS = {
  ru: '#d94848', 'ru-latn': '#e88a7a', 'uz-latn': '#1d9a8a', 'uz-cyrl': '#2f6fd6', en: '#7b5cd6', de: '#e0a020', it: '#3aa655',
  es: '#e2672b', fr: '#3c8ad8', pt: '#8e9b2c', tr: '#c23b77', kk: '#18a3c4', und: '#9a9a9a',
};
const langName = l => LANG_NAMES[l] || l;
const langCol = l => LANG_COLORS[l] || '#888';
// Коды признаний (classifyLove) → коды языков сообщений
const LOVE_LANG = { uz: 'uz', ru: 'ru', 'ru-latn': 'ru-latn', en: 'en', de: 'de', it: 'it', es: 'es', pt: 'pt', fr: 'fr', tr: 'tr', kk: 'kk', ky: 'ky', tg: 'tg' };
const LOVE_LANG_NAMES = { uz: 'узбекский', ky: 'киргизский', tg: 'таджикский' };
const loveLangName = l => LOVE_LANG_NAMES[l] || langName(l);

// Узбекские слова сравниваются «сложенными»: oʻ/ö/ó → o, gʻ/ğ → g, ş → sh, ç → ch, x/h, q/k; кириллица: ў→у, қ→к, ғ→г, ҳ→х.
const uzFoldLat = w => w.replace(/o'|[óòŏôöō]/g, 'o').replace(/g'|ğ/g, 'g').replace(/ş/g, 'sh').replace(/ç/g, 'ch').replace(/x/g, 'h').replace(/q/g, 'k').replace(/'/g, '');
const uzFoldCyr = w => w.replace(/ў/g, 'у').replace(/қ/g, 'к').replace(/ғ/g, 'г').replace(/ҳ/g, 'х').replace(/э/g, 'е').replace(/ъ/g, '');

const FREQ_LISTS = typeof __FREQ__ === 'object' && __FREQ__ ? __FREQ__ : {};
// Для определения языка хватает самых частых слов; длинный хвост списков только размывает голоса.
const LANG_TOP = { ru: 6000, en: 3000, de: 3000, it: 3000, es: 3000, fr: 3000, pt: 3000, tr: 3000, kk: 1500 };
let LANG_DICT = null; // слово → [[язык, место в частотном списке]]; строится при первом обращении
function langDict() {
  if (LANG_DICT) return LANG_DICT;
  const exact = new Map(), uzLat = new Map(), uzCyr = new Map(), uzApos = new Set();
  const add = (w, l, rank) => { if (!w || w.includes(' ') || w.startsWith('-')) return; const a = exact.get(w); if (!a) exact.set(w, [[l, rank]]); else if (!a.some(x => x[0] === l)) a.push([l, rank]); };
  RU_FREQ_TEXT.split('\n').slice(0, LANG_TOP.ru).forEach((w, i) => add(norm(w.trim()), 'ru', i + 1));
  for (const [l, n] of Object.entries(LANG_TOP)) if (l !== 'ru') (FREQ_LISTS[l] || '').split('\n').slice(0, n).forEach((w, i) => add(norm(w.trim()), l, i + 1));
  (FREQ_LISTS['ru-latn'] || '').split('\n').forEach((w, i) => add(norm(w.trim()), 'ru-latn', i + 1));
  (FREQ_LISTS.uz || '').split('\n').forEach((raw, i) => {
    const w = norm(raw.trim()); if (!w || w.includes(' ') || w.startsWith('-')) return;
    const fl = uzFoldLat(w), fc = uzFoldCyr(uzLat2Cyr(w));
    if (!uzLat.has(fl)) uzLat.set(fl, i + 1);
    if (!uzCyr.has(fc)) uzCyr.set(fc, i + 1);
    if (/[og]'/.test(w)) uzApos.add(w.replace(/'/g, '')); // «yo'q» → «yoq»: так пишут без знака
  });
  return (LANG_DICT = { exact, uzLat, uzCyr, uzApos });
}

const IS_CYR = /[а-яёўқғҳәіңүұөһ]/u, IS_LAT = /[a-zà-öø-ÿßœçğışñ]/u;
const UZ_SUFFIX_LAT = /(?:lar(?:ni|ga|da|dan|ning|im|ing|imiz|ingiz)|ning|dagi|yapman|yapsan|yapti|yapmiz|ganman|gansan|ganmiz|dingmi|dimmi|sizmi|sanmi|manmi|mayman|maysan|madim|mading|moqda|imni|ingni|imga|ingga|imdan|gacha|vomman|votti|vopti|yapsizmi)$/;
const UZ_SUFFIX_CYR = /(?:лар(?:ни|га|да|дан|нинг|им|инг)|нинг|даги|япман|япсан|япти|ганман|гансан|ганмиз|динг(?:ми)?|сизми|санми|майман|майсан|мадим|мадинг|моқда|мокда|имни|ингни|имга|ингга|имдан|гача)$/;
const RU_SUFFIX = /(?:ться|тся|ешь|ишь|ого|его|ому|ему|ыми|ими|ую|юю|ая|яя|ое|ые|ие|ами|ями|ость|ение|ание|ный|ной|ский|ться|ть|сь|ся|ла|ли|ло|ешь|ет|ем|ют|ут|ит|ят)$/;

// Голоса одного слова: [[язык, вес, словарное?], …]. Слово из нескольких списков делит голос пропорционально
// 1/место в списке: «you» — первое в английском и тысячное в немецком субтитровом списке, поэтому почти целиком английское.
// Кэшируется: слов в переписке намного меньше, чем сообщений.
const LANG_TOKEN_CACHE = new Map();
function tokenVotes(t) {
  let v = LANG_TOKEN_CACHE.get(t);
  if (v) return v;
  v = [];
  const D = langDict(), cyr = IS_CYR.test(t), lat = !cyr && IS_LAT.test(t);
  if (cyr || lat) {
    const ls = (D.exact.get(t) || []).slice();
    const uzr = lat ? D.uzLat.get(uzFoldLat(t)) : D.uzCyr.get(uzFoldCyr(t));
    if (uzr) ls.push([lat ? 'uz-latn' : 'uz-cyrl', uzr]);
    const inv = ls.map(([l, r]) => [l, 1 / r]), tot = sum(inv.map(x => x[1]));
    const kept = inv.filter(x => x[1] / tot >= 0.1), kt = sum(kept.map(x => x[1]));
    kept.forEach(([l, w]) => v.push([l, w / kt, true]));
    // буквы, которые выдают язык
    if (cyr) {
      if (/[ўҳ]/.test(t)) v.push(['uz-cyrl', 1.5]);
      else if (/[қғ]/.test(t) && !/[әіңүұөһ]/.test(t)) v.push(['uz-cyrl', 0.75], ['kk', 0.4]);
      if (/[әіңүұөһ]/.test(t)) v.push(['kk', 1.5]);
      if (!ls.length && !/[ўқғҳәіңүұөһ]/.test(t)) {
        if (UZ_SUFFIX_CYR.test(t) && t.length >= 5) v.push(['uz-cyrl', 0.6]);
        else v.push(['ru', RU_SUFFIX.test(t) || /[ыщь]/.test(t) ? 0.5 : 0.3]);
      }
    } else {
      if (/[a-z]'[a-z]/.test(t) && /[og]'/.test(t) && !/^(?:o'clock|l'|d'|j'|qu'|c'|n'|m'|t'|s')/.test(t)) v.push(['uz-latn', 1.5]);
      if (/ı/.test(t)) v.push(['tr', 1.5]);
      if (/[ğş]/.test(t)) v.push(['tr', 0.9], ['uz-latn', 0.4]);
      if (/[äß]/.test(t)) v.push(['de', 1]);
      if (/[öü]/.test(t)) v.push(['de', 0.5], ['tr', 0.5]);
      if (/ñ/.test(t)) v.push(['es', 1.5]);
      if (/[ãõ]/.test(t)) v.push(['pt', 1.5]);
      if (/ç/.test(t)) v.push(['fr', 0.4], ['pt', 0.4], ['tr', 0.4]);
      if (/[œæêîûëïùâ]/.test(t)) v.push(['fr', 0.8]);
      if (/[ìò]/.test(t)) v.push(['it', 1]);
      if (/è/.test(t)) v.push(['it', 0.5], ['fr', 0.5]);
      if (/[íóúá]/.test(t)) v.push(['es', 0.5], ['pt', 0.5]);
      if (!ls.length && t.length >= 5 && UZ_SUFFIX_LAT.test(t)) v.push(['uz-latn', 0.6]);
    }
  }
  if (LANG_TOKEN_CACHE.size < 300000) LANG_TOKEN_CACHE.set(t, v);
  return v;
}

// Язык сообщения: { lang, langs } — langs: все языки с заметным весом (больше одного — «смешанное» сообщение).
// Счёт — в двух переиспользуемых массивах по индексу языка: без Map и сортировки на каждое сообщение.
const LANG_IDX = Object.fromEntries(LANG_LIST.map((l, i) => [l, i]));
const LANG_SC = new Float64Array(LANG_LIST.length), LANG_WS = new Float64Array(LANG_LIST.length);
const LANG_UND = Object.freeze({ lang: 'und', langs: Object.freeze([]) });
function detectLang(toks) {
  if (!toks.length) return LANG_UND;
  LANG_SC.fill(0); LANG_WS.fill(0);
  let any = false;
  for (const t of toks) for (const [l, w, word] of tokenVotes(t)) { const i = LANG_IDX[l]; LANG_SC[i] += w; if (word) LANG_WS[i] += w; any = true; }
  if (!any) return LANG_UND;
  let bi = -1, bs = 0, ss = 0;
  for (let i = 0; i < LANG_SC.length; i++) { const v = LANG_SC[i]; if (v > bs) { ss = bs; bs = v; bi = i; } else if (v > ss) ss = v; }
  if (bs < 0.9) return LANG_UND;
  // смешанное сообщение — у второго языка тоже есть хотя бы одно уверенное словарное слово,
  // причём такое, которого нет в словаре основного языка: «у» и «минут» есть и в узбекском,
  // но «у меня созвон через пять минут» — не смесь русского с узбекским.
  const langs = [bi];
  for (let i = 0; i < LANG_SC.length; i++) if (i !== bi && LANG_WS[i] >= 0.9 && LANG_SC[i] >= bs * 0.25) {
    const li = LANG_LIST[i], lb = LANG_LIST[bi];
    let own = 0;
    for (const t of toks) { const v = tokenVotes(t); if (v.some(x => x[0] === lb && x[2])) continue; for (const [l, w, word] of v) if (l === li && word) own += w; }
    if (own >= 0.75) langs.push(i);
  }
  // одно-два неоднозначных слова без отрыва («no», «da») — язык не определить
  if (ss >= bs * 0.85 && langs.length < 2) return LANG_UND;
  langs.sort((x, y) => LANG_SC[y] - LANG_SC[x]);
  return { lang: LANG_LIST[bi], langs: langs.length ? langs.map(i => LANG_LIST[i]) : [LANG_LIST[bi]] };
}
// Кэш по сообщению: анализ периодов и «год к году» вызывает analyze() много раз.
const LANG_MSG = new WeakMap();
function langOf(m) {
  let d = LANG_MSG.get(m);
  if (!d) { d = detectLang(m.toks); LANG_MSG.set(m, d); }
  return d;
}

// Как пишут узбекское oʻ/gʻ: правильный знак ʻ, обычный апостроф ', обратный `, ’, без знака, ö/ğ (алфавит 2026).
const APOS_STYLES = [
  ['ʻ', /[og]\u02bb/u], ['’', /[og][\u2019\u02bc]/u], ['‘', /[og]\u2018/u], ['`', /[og]`/u], ["'", /[og]'/u], ['ö ğ', /[öğ]/u],
];
const APOS_NAMES = { 'ʻ': 'oʻ — правильный знак', '’': 'o’ — типографский апостроф', '‘': 'o‘ — кавычка', '`': 'o` — обратный апостроф', "'": "o' — обычный апостроф", 'ö ğ': 'ö, ğ — новый алфавит', none: 'o — без знака' };
// null — в сообщении нет слов, где нужен oʻ/gʻ
function aposStyle(text, toks) {
  for (const [k, re] of APOS_STYLES) if (re.test(text)) return k;
  const D = langDict();
  return toks.some(t => D.uzApos.has(t)) ? 'none' : null;
}

// ── Сводка по языкам для отчёта (buildModel → M.lang) ──
// Язык «заметен», если на нём не меньше 3% сообщений с определённым языком и не меньше 20 сообщений.
// Глава «Языки» показывается, только если заметных языков хотя бы два: в русской переписке её нет.
function languageSummary(R) {
  const L = R.lang; if (!L) return null;
  const people = R.people;
  const tot = new Counter(); people.forEach(s => L.by[s].forEach((c, l) => tot.inc(l, c)));
  const known = tot.total(), und = sum(people.map(s => L.und.g(s)));
  const rows = tot.most().map(([l, n]) => ({ l, n, share: known ? n / known : 0 }));
  const sig = rows.filter(r => r.share >= 0.03 && r.n >= 20);
  const sigSet = new Set(sig.map(r => r.l));
  const per = Object.fromEntries(people.map(s => {
    const c = L.by[s], k = c.total(), pr = c.most().map(([l, n]) => ({ l, n, share: k ? n / k : 0 }));
    const E = L.echo[s];
    return [s, { known: k, rows: pr, main: pr[0] ? pr[0].l : null, words: L.words[s], mixed: L.mixed.g(s), switches: L.switches.g(s),
      echo: E[1] >= 20 ? E[0] / E[1] : null, echoN: E[1], nLangs: pr.filter(r => r.n >= 20 && r.share >= 0.03).length, love: L.love[s], apos: L.apos[s] }];
  }));
  const byMonth = [...R.months.entries()].sort((a, b) => a[0] - b[0]).map(([k, Mo]) => {
    const c = Mo.lang, n = c.total(), top = c.most(1)[0];
    return { k, n, main: top && n >= 10 ? top[0] : null, share: Object.fromEntries(sig.map(r => [r.l, n ? c.g(r.l) / n : 0])) };
  });
  const transitions = []; let prev = null;
  for (const x of byMonth) { if (!x.main || !sigSet.has(x.main)) continue; if (prev && x.main !== prev.main) transitions.push({ k: x.k, from: prev.main, to: x.main }); prev = x; }
  const love = new Counter(); people.forEach(s => L.love[s].forEach((c, l) => love.inc(l, c)));
  const loveForms = L.loveForms.most(12).map(([k, n]) => { const [l, f] = k.split('\t'); return { l, f, n }; });
  const hours = sig.map(r => { const h = L.hours[r.l] || Array(24).fill(0); return { l: r.l, h, peak: h.indexOf(maxOf(h)), n: r.n }; });
  const apos = new Counter(); people.forEach(s => L.apos[s].forEach((c, k) => apos.inc(k, c)));
  const mixed = sum(people.map(s => L.mixed.g(s)));
  return {
    rows, sig, multi: sig.length >= 2, known, und, per, main: rows[0] ? rows[0].l : null, mixed, mixRate: known ? mixed / known : 0,
    pairs: L.pairs.most(6), switches: sum(people.map(s => L.switches.g(s))), byMonth, transitions,
    love: love.most().map(([l, n]) => ({ l, n })), loveForms, hours, apos: apos.most(),
    uz: { latn: tot.g('uz-latn'), cyrl: tot.g('uz-cyrl') },
  };
}
