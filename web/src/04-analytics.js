// ═══════════════════════════ Analytics (core) ═══════════════════════════
// Один проход по сообщениям → агрегаты. Результат не зависит от оформления: смена цветов, порядка
// и формата слайдов ничего не пересчитывает.

const STOPWORDS = new Set([...STOPWORDS_BASE, ...STOPWORDS_INTL, ...INTRO_WORDS, ...INTERJECTIONS].map(norm));
const CUTE_RE = Object.entries(CUTE_WORDS).map(([k, v]) => [k, new RegExp(`^(?:${v})$`, 'u')]);
const RITUALS_RE = Object.entries(RITUALS).map(([k, v]) => [k, new RegExp(`${NL}(?:${v})${NR}`, 'giu')]);
const WE = new Set(words(`мы нас нам нами наш наша наше наши нашего нашей нашему нашим наших we us our ours wir uns unser unsere unseren
  noi nostro nostra nostri nostre biz bizni bizga bizning bizda bizdan биз бизни бизга бизнинг бизда nosotros nosotras nuestro nuestra
  nous notre nos nós nosso nossa bizim bize`));
const I = new Set(words(`я меня мне мной мною мой моя мое мои моего моей моему моим моих i me my mine ich mich mir mein meine meinen
  io mio mia miei mie men meni menga mening menda mendan мен мени менга менинг менда мендан yo mí mío mía je moi mon ma mes eu
  meu minha ben beni bana benim`));
const CLAUSE_SPLIT = /[.,!?;:\n()…"«»—–]+|\s-\s/u;
const ERR_CATS = ['слитно/раздельно', 'орфография', 'мягкий знак', 'дефис'];
const ERROR_SETS = Object.fromEntries(Object.entries(ERROR_WORDS).map(([k, v]) => [k, new Set(v.map(norm))]));
const FREE = new Set([...LOVE_FREE_WORDS].map(norm));
const RU_WORD = /^[а-яё]+(?:-[а-яё]+)*$/u;
const TOPIC_RE = Object.entries(TOPICS).map(([k, v]) => [k, new RegExp(`${NL}(?:${words(v).map(norm).map(reEsc).join('|')})`, 'u')]);
const EMO_RE = Object.entries(EMOTIONS).map(([k, v]) => [k, v.re ? new RegExp(`${NL}(?:${norm(v.re)})${NR}`, 'u') : null, new Set([...(v.emoji || '')])]);
// Быстрые проверки: словари стали многоязычными и длинными, поэтому сначала одна общая регулярка —
// если в сообщении нет ни одного слова из словаря, отдельные регулярки не запускаются.
const anyOf = (list, flags) => new RegExp(list.map(rx => rx.source).join('|'), flags);
const EMO_ANY = anyOf(EMO_RE.filter(x => x[1]).map(x => x[1]), 'u');
const RIT_ANY = anyOf(RITUALS_RE.map(x => x[1]), 'iu');
// Правило признаний проверяется, только если в сообщении есть буквы его алфавита (это быстрее общей «любой из» регулярки).
const HAS_LAT = /[a-zà-öø-ÿßœçğışñ]/u, HAS_CYR = /[а-яёўқғҳіүөәңұһӯҷ]/u;
// Темы и ласковые слова зависят только от слова, поэтому результат запоминается для каждого слова.
const TOPIC_CACHE = new Map(), CUTE_CACHE = new Map();
const memo = (cache, k, f) => { let v = cache.get(k); if (v === undefined) { v = f(k); if (cache.size < 300000) cache.set(k, v); } return v; };
const topicsOf = t => memo(TOPIC_CACHE, t, w => new Set(TOPIC_RE.filter(([, rx]) => rx.test(w)).map(x => x[0])));
// Ласковые обращения из нескольких слов («gullar malikasi», «mon amour») — по всему сообщению.
const CUTE_PHRASE_RE = Object.entries(CUTE_PHRASES).map(([k, v]) => [k, new RegExp(NL + '(?:' + v + ')' + NR, 'gu')]);
const CUTE_PHRASE_ANY = anyOf(CUTE_PHRASE_RE.map(x => x[1]), 'u');
const cuteOf = t => memo(CUTE_CACHE, t, w => { const x = CUTE_RE.find(([, rx]) => rx.test(w)); return x ? x[0] : null; });

// ── Признания в любви ──
// kind: 'love' — признание, 'ambiguous' — неоднозначно, 'negated' — отрицание («не люблю»),
// 'other' — «люблю пиццу», null — ничего. n = 1, если в сообщении есть признание (повтор не считается дважды).
function classifyLove(text) {
  const low = norm(text);
  let love = 0, amb = 0, neg = 0, other = 0;
  // langs: язык → сколько признаний; forms: как именно написано («seni juda sevaman», «ti amo»)
  // forms: [[язык, как написано], …]
  let langs = null, forms = null;
  const hit = (lang, form, n = 1) => { (langs ||= {})[lang] = (langs[lang] || 0) + n; if (form) (forms ||= []).push([lang, form.trim().replace(/\s+/g, ' ')]); };
  // сначала — какие правила вообще могут сработать в этом сообщении (обычно ни одно)
  // «люблююю», «sevamaaan», «ti amooo» → обычная форма (3+ одинаковых буквы сжимаются)
  const sq = squeeze(low), lat = HAS_LAT.test(sq), cyr = HAS_CYR.test(sq);
  const rx1 = re => { re.lastIndex = 0; const r = re.test(sq); re.lastIndex = 0; return r; };
  const active = !(lat || cyr) ? [] : LOVE_INTL.filter(([, re, negRe, abc, gate]) =>
    (abc === 'lat' ? lat : abc === 'cyr' ? cyr : true) && (!gate || gate.test(sq)) && (rx1(re) || (negRe && rx1(negRe))));
  for (const sentRaw of sq.split(/(?<=[.!?;\n…])/u)) {
    const sent = sentRaw.replace(URL_RE, ' ');
    if (!sent.trim()) continue;
    const q = sent.includes('?');
    const tk = tokens(sent); // текст уже сжат
    for (const m of sent.matchAll(LOVE_EN_RE)) { if (m[1]) neg++; else { love++; hit('en', m[0]); } }
    if (LOVE_PHRASE_RE.test(sent)) { if (/(?<![а-яa-z])не (влюбл|без ума)/u.test(sent)) neg++; else { love++; hit('ru', sent.match(LOVE_PHRASE_RE)[0]); } }
    // другие языки: сначала вырезаем отрицания, потом считаем признания
    const love0 = love;
    for (const [lang, re, negRe] of active) {
      const s2 = negRe ? sent.replace(negRe, () => { neg++; return ' · '; }) : sent;
      re.lastIndex = 0;
      for (const m of s2.matchAll(re)) { if (q) amb++; else { love++; hit(lang, m[0]); } }
    }
    if (love === love0 && tk.length && tk.length <= 12) {
      const j = tk.join(' ');
      // «men ham sevaman», «juda yaxshi koraman ❤️», «seviyorum» — всё сообщение состоит из связок и глагола
      if (LOVE_SOLO_RE.test(j)) { if (q) amb++; else { love++; hit(/seviy|sevyor/.test(j) ? 'tr' : /сүйемін|суйемин/.test(j) ? 'kk' : 'uz', j); } }
      // «143», «ly», «tvb», «ss» — только если это всё сообщение
      else if (tk.length === 1 && LOVE_ABBR_SOLO.has(tk[0])) { if (q) amb++; else { love++; hit(LOVE_ABBR_LANG[tk[0]] || 'en', tk[0]); } }
    }
    for (let i = 0; i < tk.length; i++) {
      if (!LOVE_VERBS.has(tk[i])) continue;
      const before = tk.slice(Math.max(0, i - 2), i);
      const doubt = q || tk.includes('ли') || tk.includes('наверное') || tk.includes('кажется');
      const negated = before.some(w => NEGATIONS.has(w)) || (i >= 3 && NEGATIONS.has(tk[i - 3]) && LOVE_OBJECTS.has(tk[i - 2]));
      const hasObj = tk.slice(Math.max(0, i - 3), i + 4).some(w => LOVE_OBJECTS.has(w));
      const next = tk[i + 1];
      const ruForm = () => tk.slice(Math.max(0, i - 3), i + 4).filter(w => LOVE_OBJECTS.has(w) || LOVE_VERBS.has(w) || w === 'я').join(' ');
      if (tk.includes('ли')) { amb++; continue; }
      if (negated) { neg++; continue; }
      if (hasObj) { if (doubt) amb++; else { love++; hit('ru', ruForm()); } continue; }
      if (next && (LOVE_OTHER_OBJECT.has(next) || !FREE.has(next))) { other++; continue; }
      if (tk.every(w => FREE.has(w))) { if (doubt) amb++; else { love++; hit('ru', ruForm()); } } else amb++;
    }
  }
  const kind = love ? 'love' : amb ? 'ambiguous' : neg ? 'negated' : other ? 'other' : null;
  return { kind, n: love ? 1 : 0, occ: love, amb, neg, other, langs, forms };
}

function makeFillers(list) {
  const fl = (list && list.length ? list : FILLERS).map(norm).map(squeeze);
  return { single: new Set(fl.filter(f => !/\s/.test(f))), multi: fl.filter(f => /\s/.test(f)).map(f => [f, new RegExp(`(?<![\\p{L}\\p{N}-])${reEsc(f)}(?![\\p{L}\\p{N}-])`, 'gu')]) };
}

function makeIgnore(list) {
  const exact = new Set((list || []).map(w => squeeze(norm(String(w).trim()))).filter(Boolean));
  const stems = new Set([...exact].filter(w => w.length >= 3 && !/\s/.test(w)).map(stem)), cache = new Map();
  return t => {
    if (exact.has(t)) return true;
    if (!stems.size || t.length < 3) return false;
    let v = cache.get(t); if (v === undefined) { v = stems.has(stem(t)); cache.set(t, v); }
    return v;
  };
}

function analysisRange(msgs, opt) {
  const real = msgs.filter(m => !m.service);
  if (!real.length) throw new Error('В чате нет сообщений.');
  const firstDay = real[0].day, lastDay = real[real.length - 1].day;
  let start, end;
  if (opt.period === 'all' || !opt.period) { start = firstDay; end = lastDay; }
  else if (opt.period === 'custom') { start = parseIsoDay(opt.from) ?? firstDay; end = parseIsoDay(opt.to) ?? lastDay; }
  else { const y = +opt.period; start = dayOf(y, 0, 1); end = dayOf(y, 11, 31); }
  // Границы экспорта: по умолчанию — первое и последнее сообщение. Их можно задать вручную,
  // если экспорт сделан позже последнего сообщения (тогда хвост — настоящая тишина).
  const exFrom = parseIsoDay(opt.exportFrom), exTo = parseIsoDay(opt.exportTo);
  start = Math.max(start, exFrom ?? firstDay);
  end = Math.min(end, exTo ?? lastDay);
  const today = Math.floor((Date.now() - (opt.dayStart || 0) * HOUR) / DAY) + 1;
  end = Math.min(end, today); // будущие даты никогда не считаются тишиной
  if (start > end) throw new Error('В выбранном периоде нет сообщений.');
  return { start, end, firstDay, lastDay, exportStartKnown: exFrom != null, exportEndKnown: exTo != null };
}

async function analyze(msgs, names, opt, onProgress) {
  opt = Object.assign({ period: 'all', top: 12, gapMinutes: 60, dailyMetric: 'messages', maxPeople: 6, dayStart: 5, ignore: [], hidden: [] }, opt);
  const rng0 = analysisRange(msgs, opt);
  const { start, end } = rng0;
  const inrange = msgs.filter(m => m.day >= start && m.day <= end);
  const service = inrange.filter(m => m.service);
  const allreal = inrange.filter(m => !m.service);
  const fwd = allreal.filter(m => m.fwd);
  let real = allreal.filter(m => !m.fwd);
  if (!real.length) throw new Error('В периоде только репосты и служебные сообщения.');

  // Участники: до maxPeople самых активных, остальные объединяются в «Остальные» (групповые чаты).
  const cnt = new Counter(); real.forEach(m => cnt.inc(m.sid));
  let people = cnt.most().map(x => x[0]);
  if (opt.me && people.includes(opt.me)) people = [opt.me, ...people.filter(s => s !== opt.me)];
  const OTHER = '__other';
  const keep = new Set(people.slice(0, opt.maxPeople));
  const otherSids = people.filter(s => !keep.has(s));
  names = Object.assign({}, names);
  if (otherSids.length) {
    real = real.map(m => (keep.has(m.sid) ? m : Object.assign({}, m, { sid: OTHER, origSid: m.sid })));
    names[OTHER] = `Остальные (${otherSids.length})`;
  }
  people = [...people.slice(0, opt.maxPeople), ...(otherSids.length ? [OTHER] : [])];
  people.forEach(s => { if (!names[s]) names[s] = s; });
  const pset = new Set(people);

  const ignore = new Set(opt.ignore.map(norm).map(squeeze));
  const fill = makeFillers(opt.fillers);
  const stop = new Set([...(opt.keepStopwords ? [] : STOPWORDS), ...fill.single, ...ignore]);
  // «Не учитывать слова» и слова-паразиты убираем из списков во всех формах: «раиль» → и «раиля», «посмотрим» → и «посмотри»
  const isIgnored = makeIgnore([...ignore, ...fill.single]);
  const hidden = new Set(opt.hidden || []);

  const per = f => Object.fromEntries(people.map(s => [s, f()]));
  const pp = per(zeros), wordsBy = per(() => new Counter()), allWordsBy = per(() => new Counter()),
    cuteBy = per(() => new Counter()), fillerBy = per(() => new Counter()), emojiBy = per(() => new Counter()),
    stickerBy = per(() => new Counter()), ritualBy = per(() => new Counter()), repeatMsgs = per(() => new Counter()),
    hours = per(() => Array(24).fill(0)), weekday = per(() => Array(7).fill(0)),
    grammar = per(() => Object.assign(zeros(), { cats: new Counter(), examples: new Counter(), langWords: new Counter(), langErr: new Counter() })),
    greetBy = per(() => new Counter()), agreeBy = per(() => new Counter()), openerBy = per(() => new Counter()), punct = per(zeros),
    topicBy = per(() => new Counter()), emoBy = per(() => new Counter()), laughBy = per(() => new Counter()), lenBy = per(() => []);
  const phrases = new Counter(), phraseBy = {}, questionMsgs = new Counter(), loveDays = new Counter(), firstLove = {};
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const months = new Map();
  const loveSamples = { love: [], ambiguous: [], negated: [], other: [] };
  // ── языки ──
  const LG = { by: per(() => new Counter()), words: per(() => new Counter()), und: new Counter(), mixed: new Counter(), switches: new Counter(),
    echo: per(() => [0, 0]), pairs: new Counter(), hours: {}, apos: per(() => new Counter()), love: per(() => new Counter()), loveForms: new Counter() };
  const lastLang = {};
  let prevLang = null;
  const firsts = {};
  let longestLaugh = ['', null, null], longestMsg = null;
  const monthOf = mk => {
    let M = months.get(mk);
    if (!M) {
      M = { cnt: new Counter(), words: new Counter(), lang: new Counter(), love: new Counter(), laugh: new Counter(), q: new Counter(), cute: new Counter(), media: new Counter(), voice: new Counter(), night: new Counter(), emoji: new Counter(), wordsC: new Counter(), topics: new Counter(), emos: new Counter(), days: new Set() };
      months.set(mk, M);
    }
    return M;
  };
  const firstOf = (k, m, i) => { if (!firsts[k]) firsts[k] = { t: m.t, sid: m.sid, day: m.day, i }; };

  for (const m of fwd) pp[keep.has(m.sid) ? m.sid : OTHER].fwd += 1;

  const CH = 3000;
  for (let k = 0; k < real.length; k++) {
    if (onProgress && k % CH === 0) { onProgress(k / real.length); await tick(); }
    const m = real[k];
    const sid = m.sid, P = pp[sid];
    P.msgs += 1; P.chars += [...m.text].length; P.words += m.toks.length;
    if (m.edited) P.edited += 1;
    if (m.reply != null) P.replies += 1;
    if (m.links) P.links += m.links;
    const M = monthOf(monthKey(m.day));
    M.cnt.inc(sid); M.words.inc(sid, m.toks.length); M.days.add(m.day);
    if (m.media) {
      P['media_' + m.media] += 1; M.media.inc(m.media);
      if (['voice_message', 'video_message', 'audio_file', 'video_file'].includes(m.media)) P['dur_' + m.media] += m.duration;
      if (m.media === 'voice_message' || m.media === 'video_message') M.voice.inc(sid, m.duration);
      if (m.media === 'photo') firstOf('photo', m, k);
      if (m.media === 'voice_message') firstOf('voice', m, k);
    }
    if (m.sticker) { stickerBy[sid].inc(m.sticker); P.stickers += 1; }
    const tt = new Date(m.t), h = tt.getUTCHours();
    hours[sid][h] += 1; heat[(tt.getUTCDay() + 6) % 7][h] += 1; weekday[sid][dWeekday(m.day)] += 1;
    if (h < 5) { P.night += 1; M.night.inc(sid); }
    const text = m.text;
    if (!text.trim()) continue;
    P.text_msgs += 1; lenBy[sid].push(m.toks.length);
    const low = norm(text), toks = m.toks;

    // Язык сообщения
    const LD = langOf(m), lg = LD.lang;
    if (lg === 'und') LG.und.inc(sid);
    else {
      LG.by[sid].inc(lg); LG.words[sid].inc(lg, toks.length); M.lang.inc(lg);
      (LG.hours[lg] ||= Array(24).fill(0))[h] += 1;
      if (LD.langs.length > 1) { LG.mixed.inc(sid); LG.pairs.inc(LD.langs.slice(0, 2).sort().join('+')); }
      if (lastLang[sid] && lastLang[sid] !== lg) LG.switches.inc(sid);
      lastLang[sid] = lg;
      // эхо: отвечаешь ли ты на языке собеседника (его последнее сообщение — не раньше 6 часов назад)
      if (prevLang && prevLang.sid !== sid && prevLang.cv === m.cv && m.t - prevLang.t <= 6 * HOUR) { const E = LG.echo[sid]; E[1] += 1; if (prevLang.lang === lg) E[0] += 1; }
      prevLang = { sid, lang: lg, t: m.t, cv: m.cv };
      if (lg === 'uz-latn' || LD.langs.includes('uz-latn')) { const a = aposStyle(text, toks); if (a) LG.apos[sid].inc(a); }
    }
    const L = classifyLove(text);
    if (L.langs) for (const l in L.langs) LG.love[sid].inc(l, L.langs[l]);
    if (L.forms) for (const [l, f] of L.forms) LG.loveForms.inc(l + '\t' + f);
    if (L.kind) {
      P['love_' + L.kind] += 1;
      if (loveSamples[L.kind].length < 400) loveSamples[L.kind].push(k);
    }
    if (L.n) {
      P.love_msgs += 1; P.love_words += L.occ; M.love.inc(sid);
      loveDays.inc(m.day); if (!(sid in firstLove)) firstLove[sid] = m.t;
      firstOf('love', m, k);
    }
    const em = emojis(text);
    em.forEach(e => emojiBy[sid].inc(e));
    P.emoji += em.length; M.emoji.inc(sid, em.length);
    P.hearts += em.filter(e => HEARTS.has(first(e))).length;
    const laughEm = em.filter(e => LAUGH_EMOJI.has(first(e))).length;
    const lt = m.rawToks.filter(t => LAUGH_TOKEN_RE.test(t) || LAUGH_TOKEN_RE.test(squeeze(t)));
    const laughSet = new Set(lt.map(squeeze));
    if (lt.length || laughEm) {
      P.laugh_msgs += 1; P.laugh_tokens += lt.length + laughEm; M.laugh.inc(sid);
      for (const t of lt) { laughBy[sid].inc(t.length > 14 ? t.slice(0, 14) + '…' : t); if (t.length > longestLaugh[0].length) longestLaugh = [t, sid, m.t]; }
      firstOf('laugh', m, k);
    }
    P.smiles += count(text, SMILE_BRACKET_RE); P.sad += count(text, SAD_BRACKET_RE);
    if (text.includes('?')) {
      P.questions += 1; M.q.inc(sid);
      if (toks.length >= 1 && toks.length <= 6) questionMsgs.inc(toks.join(' ') + '?');
    }
    if (text.includes('!')) P.exclaim += 1;
    const PU = punct[sid];
    PU.dots += count(text, /\.\.\.|…/gu); PU.excl += count(text, /!/gu); PU.q += count(text, /\?/gu);
    PU.commas += count(text, /,/gu); PU.brackets += count(text, /\)+/gu);
    if (/[.!?…)]$/.test(text.trim())) PU.endPunct += 1;
    const letters = [...text].filter(c => LETTER.test(c));
    if (letters.length >= 5 && letters.every(isUpper)) P.caps += 1;
    if (letters.length && letters.every(c => !isUpper(c))) P.lower += 1;
    if (RIT_ANY.test(low)) for (const [rk, rx] of RITUALS_RE) { const n = count(low, rx); if (n) ritualBy[sid].inc(rk, n); }
    P.we += toks.filter(t => WE.has(t)).length; P.i += toks.filter(t => I.has(t)).length;
    const lowJ = toks.join(' ');
    for (const g of GREETINGS) if (lowJ === g || lowJ.startsWith(g + ' ')) { greetBy[sid].inc(g); break; }
    if (toks.length <= 3) for (const a of AGREEMENTS) if (lowJ === a || lowJ.startsWith(a + ' ')) { agreeBy[sid].inc(a); break; }
    if (toks[0]) openerBy[sid].inc(toks[0]);
    const tps = new Set(); for (const t of toks) for (const tn of topicsOf(t)) tps.add(tn);
    if (tps.size) for (const [tn] of TOPIC_RE) if (tps.has(tn)) { topicBy[sid].inc(tn); M.topics.inc(tn); P.topic_msgs += 1; }
    const emoText = EMO_ANY.test(lowJ);
    for (const [en, rx, es] of EMO_RE) {
      if ((emoText && rx && rx.test(lowJ)) || em.some(e => es.has(first(e))) || (en === 'юмор' && laughSet.size)) { emoBy[sid].inc(en); M.emos.inc(en); }
    }
    let cuteHit = false, inPhrase = null;
    if (CUTE_PHRASE_ANY.test(lowJ)) {
      // слова внутри найденной фразы («hayotim» в «hayotim bog'ining sarvi ravoni») второй раз не считаются
      const starts = []; let o = 0; for (const t of toks) { starts.push(o); o += t.length + 1; }
      for (const [label, rx] of CUTE_PHRASE_RE) for (const x of lowJ.matchAll(rx)) {
        cuteBy[sid].inc(label); P.cute += 1; M.cute.inc(sid); cuteHit = true;
        inPhrase ||= new Set();
        starts.forEach((s, i) => { if (s >= x.index && s < x.index + x[0].length) inPhrase.add(i); });
      }
    }
    const clean = [];
    for (let ti = 0; ti < toks.length; ti++) {
      const t = toks[ti];
      if (laughSet.has(t) || LAUGH_TOKEN_RE.test(t)) continue;
      clean.push(t);
      allWordsBy[sid].inc(t);
      const label = inPhrase && inPhrase.has(ti) ? null : cuteOf(t);
      if (label) { cuteBy[sid].inc(label); P.cute += 1; M.cute.inc(sid); cuteHit = true; }
      if (t.length > 1 && !stop.has(t) && !isIgnored(t) && !/^\d+$/.test(t)) { wordsBy[sid].inc(t); M.wordsC.inc(t); }
    }
    if (cuteHit) firstOf('cute', m, k);
    // Фразы и паразиты — внутри фрагментов между знаками препинания; удалённые слова не «склеивают» соседей.
    for (const clause of low.replace(URL_RE, ' ').split(CLAUSE_SPLIT)) {
      const ct = tokens(clause).map(squeeze);
      if (!ct.length) continue;
      const cj = ' ' + ct.join(' ') + ' ';
      for (const t of ct) if (fill.single.has(t)) { fillerBy[sid].inc(t); P.fillers += 1; }
      for (const [f, rx] of fill.multi) { const n = count(cj, rx); if (n) { fillerBy[sid].inc(f, n); P.fillers += n; } }
      for (const n of [2, 3]) {
        for (let i = 0; i + n <= ct.length; i++) {
          const g = ct.slice(i, i + n);
          if (g.some(w => isIgnored(w) || LAUGH_TOKEN_RE.test(w) || /^\d+$/.test(w) || fill.single.has(w))) continue;
          if (!g.some(w => !stop.has(w) && w.length > 1)) continue;
          if (stop.has(g[n - 1]) && !LOVE_OBJECTS.has(g[n - 1]) && g[n - 1] !== 'тебе') continue;
          const key = g.join(' ');
          phrases.inc(key); (phraseBy[key] = phraseBy[key] || new Counter()).inc(sid);
        }
      }
    }
    if (clean.length >= 2 && clean.length <= 7) repeatMsgs[sid].inc(clean.join(' '));
    if (!hidden.has(m.id) && (!longestMsg || toks.length > longestMsg[0])) longestMsg = [toks.length, sid, m.t, text, k];
    // Грамотность (эвристика): ошибки и стиль считаются отдельно.
    const G = grammar[sid];
    // Грамотность: каждое слово проверяется словарём ошибок своего языка, и делим на слова этих же языков.
    // Русские проверки — только для русской кириллицы: узбекская и казахская кириллица их не «портят».
    const ruOff = (lg === 'uz-cyrl' || lg === 'kk') && !LD.langs.includes('ru');
    const ruW = ruOff ? 0 : toks.filter(t => RU_WORD.test(t)).length;
    G.words += ruW; if (ruW) G.langWords.inc('ru', ruW);
    const elangs = LD.langs.filter(l => INTL_ERRORS[l]);
    if (elangs.length) {
      const kb = elangs.includes('uz-cyrl') && /[ўқғҳ]/.test(low);
      for (const l of elangs) {
        const cyr = l === 'uz-cyrl', D = INTL_ERRORS[l], SL = INTL_SLANG_SETS[l];
        let n = 0;
        for (const t of toks) {
          if (cyr !== IS_CYR.test(t) || !/\p{L}/u.test(t)) continue;
          n++;
          if (D.has(t) || (kb && cyr && UZC_ERRORS_KB.has(t))) { G.cats.inc(INTL_ERR_CAT); G.errors++; G.examples.inc(t); G.langErr.inc(l); }
          if (SL && SL.has(t)) G.slang++;
        }
        if (l === 'en') for (const mm of low.matchAll(EN_OF_RE)) { G.cats.inc(INTL_ERR_CAT); G.errors++; G.examples.inc(mm[0]); G.langErr.inc(l); }
        G.words += n; G.langWords.inc(l, n);
      }
    }
    if (!ruOff) for (const t of toks) {
      for (const c of ['слитно/раздельно', 'орфография']) if (ERROR_SETS[c] && ERROR_SETS[c].has(t)) { G.cats.inc(c); G.errors++; G.examples.inc(t); }
      if (NO_SOFT_SIGN_RE.test(t) && !NO_SOFT_SIGN_OK.has(t) && toks.includes('ты')) { G.cats.inc('мягкий знак'); G.errors++; G.examples.inc(t); }
      if (SLANG_WORDS.has(t)) G.slang++;
    }
    const hy = ruOff ? null : low.match(NO_HYPHEN_RE);
    if (hy) { G.cats.inc('дефис', hy.length); G.errors += hy.length; hy.forEach(x => G.examples.inc(x.trim())); }
    if (toks.length >= 3) {
      const fl = [...text.trim()].find(c => LETTER.test(c));
      if (fl) { G.cap_total += 1; G.cap_ok += isUpper(fl) ? 1 : 0; }
    }
    if (!ruOff) for (const mm of text.toLowerCase().matchAll(COMMA_CONJ_RE)) { G.comma_total += 1; G.comma_ok += mm[1] ? 1 : 0; }
    if (/ё/i.test(text)) G.yo += 1;
  }
  if (onProgress) onProgress(1);

  // ── по дням ──
  const byDay = new Map();
  for (let d = start; d <= end; d++) byDay.set(d, { cnt: new Counter(), words: new Counter(), first: null, firstT: null });
  for (const m of real) {
    const D = byDay.get(m.day);
    D.cnt.inc(m.sid); D.words.inc(m.sid, m.toks.length);
    if (D.first == null) { D.first = m.sid; D.firstT = m.t; }
  }
  for (const D of byDay.values()) {
    const src = opt.dailyMetric === 'words' ? D.words : D.cnt;
    if (!src.size) { D.winner = null; continue; }
    const top = src.most();
    D.winner = top.length > 1 && top[0][1] === top[1][1] ? 'tie' : top[0][0];
  }
  const firstCnt = new Counter(), winCnt = new Counter(), silent = [];
  for (const [d, D] of byDay) { if (D.first) firstCnt.inc(D.first); else silent.push(d); if (D.winner) winCnt.inc(D.winner); }
  let bestStreak = 0, cur = 0, curStart = null, bestRange = null;
  for (const [d, D] of byDay) {
    if (D.first) { cur += 1; if (cur === 1) curStart = d; if (cur > bestStreak) { bestStreak = cur; bestRange = [curStart, d]; } }
    else cur = 0;
  }
  let longestGap = [0, null, null];
  for (let i = 1; i < real.length; i++) { const g = real[i].t - real[i - 1].t; if (g > longestGap[0]) longestGap = [g, real[i - 1].t, real[i].t]; }

  // ── ответы и разговоры ──
  const replyTimes = per(() => []), turnLen = per(() => []), convStart = new Counter(), convs = [];
  const gapLimit = opt.gapMinutes * 60000;
  let cstart = null, runSid = null, runN = 0;
  real.forEach((m, i) => {
    const prev = i ? real[i - 1] : null;
    // разные переписки (режимы «Вселенная» и «Объединённая») — не продолжение друг друга
    const same = prev && prev.cv === m.cv;
    if (!prev || !same || m.t - prev.t > gapLimit) {
      if (cstart) convs.push([cstart[0], prev.t, cstart[1], i - cstart[2]]);
      cstart = [m.t, m.sid, i]; convStart.inc(m.sid);
    }
    if (same && prev.sid !== m.sid && m.t - prev.t <= 6 * HOUR) replyTimes[m.sid].push((m.t - prev.t) / 1000);
    if (m.sid !== runSid || !same) { if (runSid != null) turnLen[runSid].push(runN); runSid = m.sid; runN = 0; }
    runN += 1;
  });
  if (runSid != null) turnLen[runSid].push(runN);
  if (cstart) convs.push([cstart[0], real[real.length - 1].t, cstart[1], real.length - cstart[2]]);
  const biggestConv = convs.reduce((a, c) => (!a || c[3] > a[3] ? c : a), null);

  const calls = { count: 0, dur: 0, missed: 0, byMonth: new Counter() };
  for (const m of service) {
    if (m.action === 'phone_call' || m.action === 'group_call') {
      calls.count += 1; calls.dur += m.callDur;
      calls.byMonth.inc(monthKey(m.day), m.callDur);
      if (['missed', 'busy', 'hangup'].includes(m.discard) && !m.callDur) calls.missed += 1;
    }
  }

  for (const s of people) {
    const G = grammar[s], P = pp[s], w = Math.max(G.words, 1);
    G.err_per1000 = G.errors / w * 1000; G.slang_per1000 = G.slang / w * 1000;
    G.cat_per1000 = Object.fromEntries(ERR_CATS.map(c => [c, G.cats.g(c) / w * 1000]));
    if (G.cats.g(INTL_ERR_CAT)) G.cat_per1000[INTL_ERR_CAT] = G.cats.g(INTL_ERR_CAT) / w * 1000;
    // по языкам: ошибок на 1000 слов этого языка (только где слов хватает)
    G.byLang = Object.fromEntries([...G.langWords].filter(([, n]) => n >= 100).map(([l, n]) => [l, { words: n, errors: l === 'ru' ? G.errors - G.cats.g(INTL_ERR_CAT) : G.langErr.g(l), per1000: (l === 'ru' ? G.errors - G.cats.g(INTL_ERR_CAT) : G.langErr.g(l)) / n * 1000 }]));
    G.cap = G.cap_total ? G.cap_ok / G.cap_total : null;
    G.comma = G.comma_total >= 5 ? G.comma_ok / G.comma_total : null;
    // Индекс аккуратности (эвристика): только ошибки и запятые. Сленг и строчные буквы — это стиль, не ошибки.
    const e1 = Math.max(0, 1 - G.err_per1000 / 25);
    G.score = Math.round(100 * (G.comma == null ? e1 : 0.65 * e1 + 0.35 * G.comma));
    G.lowData = G.words < 300;
    const R = ritualBy[s];
    P.cute_score = (P.cute * 2 + P.love_words * 3 + P.hearts * 2 + P.smiles * 0.5 + R.g('целую') * 2 + R.g('обнимаю') * 2 + R.g('скучаю') * 2) / Math.max(P.msgs, 1) * 100;
    P.avg_words = P.text_msgs ? P.words / P.text_msgs : 0;
    P.median_words = median(lenBy[s]) || 0;
  }

  const common = new Counter();
  if (people.length >= 2) for (const [w] of wordsBy[people[0]]) if (people.every(s => wordsBy[s].has(w))) common.set(w, Math.min(...people.map(s => wordsBy[s].g(w))));
  const totalWords = new Counter();
  people.forEach(s => wordsBy[s].forEach((c, w) => totalWords.inc(w, c)));
  let topPh = [];
  for (const [ph, c] of phrases.most(500)) {
    if (c < 3) break;
    if (topPh.some(([big]) => big !== ph && big.includes(ph) && phrases.g(big) >= c * 0.8)) continue;
    topPh = topPh.filter(([b, bc]) => !(ph.includes(b) && c >= bc * 0.8));
    topPh.push([ph, c]);
    if (topPh.length >= Math.max(opt.top, 20)) break;
  }

  return {
    opt, range: rng0, start, end, people, names, pp, wordsBy, allWordsBy, totalWords, cuteBy, fillerBy, emojiBy, stickerBy, ritualBy,
    phrases: topPh, phraseBy, repeatMsgs, questionMsgs, hours, heat, months, weekday, loveDays, firstLove, loveSamples, firsts,
    longestLaugh, longestMsg, grammar, byDay, firstCnt, winCnt, silent, bestStreak: [bestStreak, bestRange],
    longestGap, replyTimes, convStart, convs, biggestConv, turnLen, calls, common, greetBy, agreeBy, openerBy, punct,
    topicBy, emoBy, laughBy, lenBy, real, OTHER, group: people.length > 2, lang: LG,
    total: real.length, totalFwd: fwd.length, firstMsg: real[0], lastMsg: real[real.length - 1], daysTotal: byDay.size,
  };
}

// Строки таблиц грамотности: категории ошибок (с «другими языками», только если такие ошибки есть)
// и ошибки по каждому языку, если хотя бы у одного человека два языка по 100+ слов.
function gramCats(G, people) { return people.some(s => G[s].cats.g(INTL_ERR_CAT)) ? [...ERR_CATS, INTL_ERR_CAT] : ERR_CATS; }
function gramLangs(G, people) {
  const ls = new Set();
  for (const s of people) for (const l of Object.keys(G[s].byLang || {})) ls.add(l);
  return ls.size >= 2 ? LANG_LIST.filter(l => ls.has(l)) : [];
}
const gramLangVal = (G, s, l) => { const x = (G[s].byLang || {})[l]; return x ? x.per1000 : null; };
