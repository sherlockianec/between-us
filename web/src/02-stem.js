// ═══════════════════════════ Linguistics: stemming ═══════════════════════════
// Стеммер Snowball для русского языка (алгоритм М. Портера, snowballstem.org).
// Объединяет словоформы: «котик», «котика», «котику» → «котик». Это не полноценная лемматизация,
// но работает локально и без словарей. В интерфейсе показывается самая частая форма группы.

const RU_VOW = 'аеиоуыэюя';
const PG1 = ['вшись', 'вши', 'в'], PG2 = ['ившись', 'ывшись', 'ивши', 'ывши', 'ив', 'ыв'];
const ADJ = ['ими', 'ыми', 'его', 'ого', 'ему', 'ому', 'ее', 'ие', 'ые', 'ое', 'ей', 'ий', 'ый', 'ой', 'ем', 'им', 'ым', 'ом',
  'их', 'ых', 'ую', 'юю', 'ая', 'яя', 'ою', 'ею'];
const PART1 = ['ем', 'нн', 'вш', 'ющ', 'щ'], PART2 = ['ивш', 'ывш', 'ующ'];
const REFL = ['ся', 'сь'];
const VERB1 = ['ла', 'на', 'ете', 'йте', 'ли', 'й', 'л', 'ем', 'н', 'ло', 'но', 'ет', 'ют', 'ны', 'ть', 'ешь', 'нно'];
const VERB2 = ['ила', 'ыла', 'ена', 'ейте', 'уйте', 'ите', 'или', 'ыли', 'ей', 'уй', 'ил', 'ыл', 'им', 'ым', 'ен', 'ило', 'ыло',
  'ено', 'ят', 'ует', 'уют', 'ит', 'ыт', 'ены', 'ить', 'ыть', 'ишь', 'ую', 'ю'];
const NOUN = ['иями', 'ями', 'ами', 'ией', 'иям', 'ием', 'иях', 'ев', 'ов', 'ие', 'ье', 'еи', 'ии', 'ей', 'ой', 'ий', 'ям', 'ем',
  'ам', 'ом', 'ах', 'ях', 'ию', 'ью', 'ия', 'ья', 'а', 'е', 'и', 'й', 'о', 'у', 'ы', 'ь', 'ю', 'я'];

// Находит самое длинное окончание из обеих групп; для первой группы перед окончанием должна быть «а» или «я».
function among(s, g1, g2) {
  let best = null, isG1 = false;
  for (const e of g1) if (s.endsWith(e) && (!best || e.length > best.length)) { best = e; isG1 = true; }
  for (const e of g2) if (s.endsWith(e) && (!best || e.length > best.length)) { best = e; isG1 = false; }
  if (!best) return null;
  if (isG1) { const c = s[s.length - best.length - 1]; if (c !== 'а' && c !== 'я') return null; }
  return s.slice(0, s.length - best.length);
}

const STEM_CACHE = new Map();
function stem(word) {
  let w = word.replace(/ё/g, 'е');
  if (w.length < 3) return w;
  const cached = STEM_CACHE.get(w);
  if (cached) return cached;
  // не русское слово (латиница, узбекская или казахская кириллица) — свой стеммер
  if (!/^[а-я-]+$/.test(w) || (/(?:лар|ман|сан|нинг|ни|га|да|дан|ми|чи|им|инг|миз|сиз|ди|дим)$/.test(w) && !ruRank(w) && wordLang(w) === 'uz-cyrl')) {
    const out = /\p{L}/u.test(w) ? stemIntl(w) : w;
    if (STEM_CACHE.size < 300000) STEM_CACHE.set(w, out);
    return out;
  }
  let rvI = w.length;
  for (let i = 0; i < w.length; i++) if (RU_VOW.includes(w[i])) { rvI = i + 1; break; }
  let r1 = w.length, r2 = w.length;
  for (let i = 1; i < w.length; i++) if (!RU_VOW.includes(w[i]) && RU_VOW.includes(w[i - 1])) { r1 = i + 1; break; }
  for (let i = r1 + 1; i < w.length; i++) if (!RU_VOW.includes(w[i]) && RU_VOW.includes(w[i - 1])) { r2 = i + 1; break; }
  const pre = w.slice(0, rvI);
  let rv = w.slice(rvI);
  // шаг 1
  let r = among(rv, PG1, PG2);
  if (r !== null) rv = r;
  else {
    r = among(rv, [], REFL); if (r !== null) rv = r;
    r = among(rv, [], ADJ);
    if (r !== null) { rv = r; const p = among(rv, PART1, PART2); if (p !== null) rv = p; }
    else {
      r = among(rv, VERB1, VERB2);
      if (r !== null) rv = r;
      else { r = among(rv, [], NOUN); if (r !== null) rv = r; }
    }
  }
  // шаг 2
  if (rv.endsWith('и')) rv = rv.slice(0, -1);
  // шаг 3: словообразовательные окончания в R2
  let full = pre + rv;
  for (const e of ['ость', 'ост']) if (full.endsWith(e) && full.length - e.length >= r2) { full = full.slice(0, -e.length); break; }
  rv = full.slice(pre.length);
  // шаг 4
  if (rv.endsWith('нн')) rv = rv.slice(0, -1);
  else {
    const s2 = among(rv, [], ['ейше', 'ейш']);
    if (s2 !== null) { rv = s2; if (rv.endsWith('нн')) rv = rv.slice(0, -1); }
    else if (rv.endsWith('ь')) rv = rv.slice(0, -1);
  }
  const out = pre + rv;
  if (STEM_CACHE.size < 300000) STEM_CACHE.set(w, out);
  return out;
}

// ── Другие языки: лёгкие стеммеры ──
// Только отрезают окончания (корень не меняют), поэтому ошибаются в сторону «не объединить», а не «склеить лишнее».
// Язык слова — по тем же частотным словарям, что и язык сообщения (tokenVotes, 02-lang.js).
const byLen = a => a.slice().sort((x, y) => y.length - x.length);
function stripEnd(w, ends, min = 3, times = 1) {
  for (let k = 0; k < times; k++) {
    const e = ends.find(x => w.length - x.length >= min && w.endsWith(x));
    if (!e) break;
    w = w.slice(0, -e.length);
  }
  return w;
}
function stemEn(w) {
  w = w.replace(/'s$/, '');
  if (w.length <= 3) return w;
  if (/[^aeiou]ie[sd]$/.test(w)) return w.slice(0, -3) + 'y';
  const m = w.match(/^(.{3,}?)(?:ing|ed)$/);
  if (m) { let b = m[1]; if (/([bdgkmnprt])\1$/.test(b)) b = b.slice(0, -1); return b.replace(/e$/, ''); }
  if (/(?:ss|us|is)$/.test(w)) return w;
  if (/(?:ch|sh|x|z|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s')) return w.slice(0, -1).replace(/e$/, '');
  return w.replace(/e$/, '');
}
const DE_ENDS = byLen(['ern', 'em', 'en', 'er', 'es', 'e']);
const stemDe = w => { w = w.replace(/ß/g, 'ss'); const s = stripEnd(w, DE_ENDS); return s === w && /[bdfghklmnrt]s$/.test(w) && w.length > 4 ? w.slice(0, -1) : s; };
const IT_ENDS = byLen(['issimo', 'issima', 'issimi', 'issime', 'mente', 'zione', 'zioni', 'amento', 'amenti', 'imento', 'imenti', 'ando', 'endo',
  'are', 'ere', 'ire', 'ato', 'ata', 'ati', 'ate', 'ito', 'ita', 'iti', 'ite', 'uto', 'uta', 'uti', 'ute', 'o', 'a', 'i', 'e', 'ò', 'à', 'è', 'ì', 'ù']);
const ES_ENDS = byLen(['amente', 'mente', 'ciones', 'ción', 'ando', 'iendo', 'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida', 'ito', 'ita', 'itos', 'itas',
  'ar', 'er', 'ir', 'os', 'as', 'es', 'o', 'a', 'e', 's']);
const PT_ENDS = byLen(['amente', 'mente', 'ções', 'ção', 'ando', 'endo', 'indo', 'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida', 'inho', 'inha',
  'ar', 'er', 'ir', 'os', 'as', 'es', 'o', 'a', 'e', 's']);
const FR_ENDS = byLen(['issements', 'issement', 'ements', 'ement', 'ments', 'ment', 'ations', 'ation', 'euses', 'euse', 'eux', 'ées', 'és', 'ée', 'é',
  'ions', 'ez', 'er', 'es', 'e', 's', 'x']);
const TR_ENDS = byLen(['sın', 'sin', 'sun', 'sün', 'yım', 'yim', 'dır', 'dir', 'ları', 'leri', 'lar', 'ler', 'dan', 'den', 'tan', 'ten', 'nın', 'nin', 'nun', 'nün', 'ımız', 'imiz', 'umuz', 'ümüz', 'ınız', 'iniz',
  'unuz', 'ünüz', 'da', 'de', 'ta', 'te', 'ım', 'im', 'um', 'üm', 'ın', 'in', 'un', 'ün', 'yı', 'yi', 'yu', 'yü', 'ya', 'ye', 'ı', 'i', 'u', 'ü']);
// Узбекский: слово = корень + -lar + притяжательное + падеж + частица; глаголы — личные окончания.
const UZ_ENDS_LAT = byLen(['mi', 'chi', 'ku', 'ning', 'ni', 'ga', 'ka', 'qa', 'da', 'dan', 'ta', 'imiz', 'ingiz', 'im', 'ing', 'miz', 'ngiz', 'si', 'lar',
  'man', 'san', 'siz', 'dim', 'ding', 'dik', 'dingiz', 'di', 'jon', 'ginam', 'gina']);
const UZ_ENDS_CYR = byLen(UZ_ENDS_LAT.map(e => uzFoldCyr(uzLat2Cyr(e))));
const stemUzLat = w => stripEnd(uzFoldLat(w), UZ_ENDS_LAT, 3, 3);
const stemUzCyr = w => stripEnd(uzFoldCyr(w), UZ_ENDS_CYR, 3, 3);
const STEMMERS = {
  en: stemEn, de: stemDe, it: w => stripEnd(w, IT_ENDS), es: w => stripEnd(w, ES_ENDS), pt: w => stripEnd(w, PT_ENDS), fr: w => stripEnd(w, FR_ENDS),
  tr: w => stripEnd(w, TR_ENDS, 3, 2), 'uz-latn': stemUzLat, 'uz-cyrl': stemUzCyr, kk: w => w,
};
// Основы всех слов частотных словарей — чтобы узнать язык незнакомой формы: «amori» → основа «amor» есть у «amore».
let STEM_SETS = null;
function stemSets() {
  if (STEM_SETS) return STEM_SETS;
  STEM_SETS = {};
  for (const l of ['en', 'de', 'it', 'es', 'fr', 'pt', 'tr']) STEM_SETS[l] = new Set((FREQ_LISTS[l] || '').split('\n').map(x => STEMMERS[l](norm(x.trim()))));
  const uz = (FREQ_LISTS.uz || '').split('\n').map(x => norm(x.trim())).filter(x => x && !x.includes(' ') && !x.startsWith('-'));
  STEM_SETS['uz-latn'] = new Set(uz.map(stemUzLat));
  STEM_SETS['uz-cyrl'] = new Set(uz.map(x => stemUzCyr(uzLat2Cyr(x))));
  return STEM_SETS;
}
const STEM_LAT = ['en', 'de', 'it', 'es', 'fr', 'pt', 'tr', 'uz-latn'];
// Язык отдельного слова: голоса словарей (tokenVotes) + совпадение основы со словом из словаря.
function wordLang(w) {
  const sc = {};
  let best = null, bs = 0;
  for (const [l, x] of tokenVotes(w)) { sc[l] = (sc[l] || 0) + x; if (sc[l] > bs) { bs = sc[l]; best = l; } }
  const SS = stemSets(), cyr = IS_CYR.test(w);
  const cands = (cyr ? ['uz-cyrl'] : STEM_LAT).filter(l => SS[l].has(STEMMERS[l](w)));
  // слово из 12 000 частых русских («карман», «корни») — всегда русское
  if (cyr) return cands.length && !ruRank(w) && !((sc.ru || 0) >= 0.9) && (sc.ru || 0) <= (sc['uz-cyrl'] || 0) + 0.3 ? 'uz-cyrl' : best;
  // незнакомое слово с узбекскими окончаниями («kitoblarimizni», «kitoblar»)
  if (!cands.length) return best || (w.length >= 5 && stemUzLat(w).length <= w.length - 2 && /(?:lar|ni|ga|da|dan|ning|im|ing|miz|siz|man|san|di|dim)$/.test(w) ? 'uz-latn' : null);
  if (best && cands.includes(best)) return best;
  return cands.slice().sort((a, b) => (sc[b] || 0) - (sc[a] || 0))[0];
}
function stemIntl(w) {
  const l = wordLang(w);
  const f = l && STEMMERS[l];
  // префикс языка — чтобы основы разных языков не совпадали («mal» итальянское и немецкое)
  return f ? `${l}:${f(w)}` : w;
}
