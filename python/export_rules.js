#!/usr/bin/env node
// Переносит словари и правила веб-версии (web/src) в Python-версию: python/intl_rules.json.
// Так у CLI те же признания на всех языках, ласковые слова, ритуалы, смех, ошибки и определение языка,
// что и в браузере, без ручного переписывания регулярок. Заодно пишет tests/python_parity.json —
// ответы веб-версии на набор примеров; Python-тесты проверяют, что CLI отвечает так же.
//
//   node python/export_rules.js          — обновить оба файла
//   node python/export_rules.js --check  — только проверить, что они актуальны (для тестов)
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const L = require(path.join(root, 'tests', 'load.js'))('05');

// ── JS-регулярка → Python re ──
// \p{L} → [^\W\d_], \p{N} → \d, буквы и цифры вместе → [^\W_]; класс с \p{…} — альтернатива (?:…|[…]);
// $ → \Z (в Python «$» совпадает и перед последним \n); (?<name> → (?P<name>; \u{1F600} → \U0001F600.
function propRe(props) {
  const L_ = props.includes('L'), N_ = props.includes('N');
  const bad = props.filter(p => p !== 'L' && p !== 'N');
  if (bad.length) throw new Error('не поддерживается в Python: \\p{' + bad.join(',') + '}');
  return L_ && N_ ? '[^\\W_]' : L_ ? '[^\\W\\d_]' : '\\d';
}
function pyRe(src) {
  let out = '', i = 0;
  const brace = (j) => { const k = src.indexOf('}', j); if (k < 0) throw new Error('}'); return k; };
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      const n = src[i + 1];
      if (n === 'p' || n === 'P') { if (n === 'P') throw new Error('\\P'); const k = brace(i); out += propRe([src.slice(i + 3, k)]); i = k + 1; continue; }
      if (n === 'u' && src[i + 2] === '{') { const k = brace(i); out += '\\U' + src.slice(i + 3, k).padStart(8, '0'); i = k + 1; continue; }
      if (n === 'k' && src[i + 2] === '<') { const k = src.indexOf('>', i); out += '(?P=' + src.slice(i + 3, k) + ')'; i = k + 1; continue; }
      if (n === '/') { out += '/'; i += 2; continue; }
      out += c + n; i += 2; continue;
    }
    if (c === '[') {
      let j = i + 1, neg = false;
      if (src[j] === '^') { neg = true; j++; }
      const items = [], props = [];
      while (src[j] !== ']') {
        if (j >= src.length) throw new Error('незакрытый класс: ' + src.slice(i, i + 40));
        if (src[j] === '\\') {
          const n = src[j + 1];
          if (n === 'p') { const k = brace(j); props.push(src.slice(j + 3, k)); j = k + 1; continue; }
          if (n === 'u' && src[j + 2] === '{') { const k = brace(j); items.push('\\U' + src.slice(j + 3, k).padStart(8, '0')); j = k + 1; continue; }
          if (n === '/') { items.push('/'); j += 2; continue; }
          items.push(src.slice(j, j + 2)); j += 2; continue;
        }
        if (src[j] === '[') { items.push('\\['); j++; continue; }
        if ('&~|'.includes(src[j]) && src[j + 1] === src[j]) { items.push('\\' + src[j]); j++; continue; }
        items.push(src[j]); j++;
      }
      const rest = items.join('');
      if (!props.length) out += '[' + (neg ? '^' : '') + (rest === '' && neg ? '\\s\\S' : rest) + ']';
      else {
        const pc = propRe(props), alt = rest ? `(?:${pc}|[${rest}])` : pc;
        out += neg ? `(?:(?!${alt})[\\s\\S])` : alt;
      }
      i = j + 1; continue;
    }
    if (c === '$') { out += '\\Z'; i++; continue; }
    if (src.startsWith('(?<', i) && src[i + 3] !== '=' && src[i + 3] !== '!') { out += '(?P<'; i += 3; continue; }
    out += c; i++;
  }
  return out;
}
const pyFlags = f => [...f].filter(c => c === 'g' || c === 'i').sort().join('');
const rx = r => (r ? { re: pyRe(r.source), flags: pyFlags(r.flags) } : null);
const strRe = (s, flags = '') => ({ re: pyRe(s), flags });
const sorted = it => [...it].sort();
const mapObj = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));

function rules() {
  const D = L.langDict();
  return {
    _about: 'Сгенерировано python/export_rules.js из web/src — не редактируйте вручную.',
    word: rx(L.WORD_RE), url: rx(L.URL_RE), nl: strRe(L.NL), nr: strRe(L.NL.replace('(?<!', '(?!')),
    norm_need: rx(L.NORM_NEED),
    laugh_token: rx(L.LAUGH_TOKEN_RE),
    has_lat: rx(L.HAS_LAT), has_cyr: rx(L.HAS_CYR),
    love: {
      intl: L.LOVE_INTL.map(([lang, re, neg, abc, gate]) => ({ lang, re: rx(re), neg: rx(neg), abc: abc || 'any', gate: rx(gate) })),
      en: rx(L.LOVE_EN_RE), phrase: rx(L.LOVE_PHRASE_RE), solo: rx(L.LOVE_SOLO_RE),
      abbr_solo: sorted(L.LOVE_ABBR_SOLO), abbr_lang: { ...L.LOVE_ABBR_LANG },
      verbs: sorted(L.LOVE_VERBS), objects: sorted(L.LOVE_OBJECTS), free: sorted(L.FREE), negations: sorted(L.NEGATIONS),
      other_object: sorted(L.LOVE_OTHER_OBJECT),
    },
    cute_words: L.CUTE_RE.map(([k, r]) => [k, rx(r)]),
    cute_phrases: L.CUTE_PHRASE_RE.map(([k, r]) => [k, rx(r)]),
    rituals: L.RITUALS_RE.map(([k, r]) => [k, rx(r)]),
    stopwords: sorted(L.STOPWORDS), fillers: [...L.FILLERS], slang: sorted(L.SLANG_WORDS),
    errors_ru: mapObj(L.ERROR_SETS, v => sorted(v)),
    no_soft_sign: rx(L.NO_SOFT_SIGN_RE), no_soft_sign_ok: sorted(L.NO_SOFT_SIGN_OK), no_hyphen: rx(L.NO_HYPHEN_RE), comma_conj: rx(L.COMMA_CONJ_RE),
    errors_intl: mapObj(L.INTL_ERRORS, m => Object.fromEntries([...m].sort())), errors_uzc_kb: Object.fromEntries([...L.UZC_ERRORS_KB].sort()),
    en_of: rx(L.EN_OF_RE), slang_intl: mapObj(L.INTL_SLANG_SETS, s => sorted(s)), intl_err_cat: L.INTL_ERR_CAT, err_cats: [...L.ERR_CATS],
    lang: {
      list: [...L.LANG_LIST], top: Object.entries(L.LANG_TOP), names: { ...L.LANG_NAMES }, names_in: { ...L.LANG_IN }, love_names: { ...L.LOVE_LANG_NAMES },
      // узбекский список — «сложенные» формы (oʻ→o, x→h, ў→у…) с местом в списке; остальные списки Python читает из web/data
      uz_lat: Object.fromEntries([...D.uzLat]), uz_cyr: Object.fromEntries([...D.uzCyr]), uz_apos: sorted(D.uzApos),
      is_cyr: rx(L.IS_CYR), is_lat: rx(L.IS_LAT),
      uz_suffix_lat: rx(L.UZ_SUFFIX_LAT), uz_suffix_cyr: rx(L.UZ_SUFFIX_CYR), ru_suffix: rx(L.RU_SUFFIX),
    },
  };
}

// Примеры для сверки Python ↔ JS: признания, ласковые слова, язык сообщения.
const PROBES = [
  'я тебя люблю', 'Люблю тебя!', 'Я не люблю это', 'люблю ли я тебя', 'Люблю пиццу', 'люблююю тебяяя', 'лублю тибя',
  'i love you', "i don't love you", 'I love pizza', 'ily', 'i luv u sooo much', 'love you babe',
  'ich liebe dich', 'ich liebe dich nicht', 'hdgdl', 'ti amo', 'ti voglio bene', 'tvb', 'te quiero', 'te amo mucho', "je t'aime", 'jtm',
  'seni seviyorum', 'seviyorum', 'men seni sevaman', 'seni sevmayman', 'seni juda yaxshi koʻraman', 'yaxshi koraman', 'sevamaaan',
  'сени севаман', 'сени яхши кўраман', 'sevasanmi?', 'pitsani yaxshi koʻraman', 'men ham', '143', 'jonim, i love you',
  'Привет, jonim! Как дела, azizim?', 'gullar malikasi', 'hayotim bogʻining sarvi ravoni', 'olamim chirogʻi', 'malikam', 'Schatz', 'amore mio',
  'xayrli tong', 'good morning babe', 'спокойной ночи', 'buongiorno amore', 'hahaha', 'xaxaxa', 'ахахах', 'jajaja', 'kkkkk', 'lmao',
  'у меня созвон через пять минут', 'salom, как дела', 'bugun nima qilyapsan', 'бугун нима қиляпсан', 'салом калайсан', 'ok', '😂😂',
  'Wie geht es dir?', 'come stai amore', '¿cómo estás?', 'tudo bem com você', 'ça va bien', 'nasılsın canım', 'сен қалайсың',
  'raxmat, xozir kelaman', 'i definately recieve it', 'vieleicht morgen', 'ҳа, қизим, хозир келаман', 'незнаю что то',
];
function parity() {
  return PROBES.map(t => {
    const love = L.classifyLove(t), toks = L.tokens(t).map(L.squeeze), lang = L.detectLang(toks);
    return {
      text: t, toks,
      love: { kind: love.kind, occ: love.occ, amb: love.amb, neg: love.neg, other: love.other, langs: love.langs ? Object.fromEntries(Object.entries(love.langs).sort()) : null },
      cute: toks.map(w => { const x = L.CUTE_RE.find(([, r]) => r.test(w)); return x ? x[0] : null; }),
      phrases: L.CUTE_PHRASE_RE.filter(([, r]) => { r.lastIndex = 0; const y = r.test(toks.join(' ')); r.lastIndex = 0; return y; }).map(x => x[0]),
      rituals: L.RITUALS_RE.filter(([, r]) => { r.lastIndex = 0; const y = r.test(L.norm(t)); r.lastIndex = 0; return y; }).map(x => x[0]),
      laugh: toks.filter(w => L.LAUGH_TOKEN_RE.test(w)),
      lang: { lang: lang.lang, langs: [...lang.langs] },
    };
  });
}

const files = [
  [path.join(root, 'python', 'intl_rules.json'), JSON.stringify(rules(), null, 0) + '\n'],
  [path.join(root, 'tests', 'python_parity.json'), JSON.stringify(parity(), null, 1) + '\n'],
];
if (require.main === module) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [f, s] of files) {
    const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
    if (cur === s) continue;
    stale++;
    if (check) console.error('устарел: ' + path.relative(root, f) + ' — запустите node python/export_rules.js');
    else { fs.writeFileSync(f, s); console.log('обновлён: ' + path.relative(root, f)); }
  }
  if (check && stale) process.exit(1);
}
module.exports = { files, pyRe };
