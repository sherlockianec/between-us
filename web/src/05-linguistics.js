// ═══════════════════════════ Linguistics ═══════════════════════════
// Леммы (группы словоформ), характерные слова (Log-Odds), речевой отпечаток, язык пары, синхронность.

let RU_RANK = null;
function ruRank(w) {
  if (!RU_RANK) { RU_RANK = new Map(); RU_FREQ_TEXT.split('\n').forEach((x, i) => { x = norm(x.trim()); if (x && !RU_RANK.has(x)) RU_RANK.set(x, i + 1); }); }
  return RU_RANK.get(w) || null; // null — слова нет среди 12 000 самых частых
}

// Объединяет словоформы по основе Snowball: {label (самая частая форма), n, forms}.
function lemmaCounter(counter) {
  const groups = new Map();
  for (const [w, c] of counter) {
    const s = stem(w);
    let g = groups.get(s);
    if (!g) { g = { label: w, top: c, n: 0, forms: new Counter() }; groups.set(s, g); }
    g.n += c; g.forms.inc(w, c);
    if (c > g.top) { g.top = c; g.label = w; }
  }
  const out = new Counter();
  out.forms = new Map();
  for (const g of groups.values()) { out.set(g.label, g.n); out.forms.set(g.label, g.forms); }
  return out;
}
// Возвращает словарь «слово → количество» в выбранном режиме (словоформы или нормализованные).
const wordView = (counter, lemma) => (lemma ? lemmaCounter(counter) : counter);

// Log-Odds с информативным априорным распределением Дирихле (Monroe, Colaresi, Quinn, 2008).
// Сравнивает частоту слова у человека с частотой у остальных и учитывает объём текста.
// Возвращает [[слово, z, count]] по убыванию z.
function logOdds(byPerson, sid, opt = {}) {
  const minCount = opt.minCount || 4, a0 = opt.alpha || 500;
  const mine = byPerson[sid], rest = new Counter();
  for (const [s, c] of Object.entries(byPerson)) if (s !== sid) c.forEach((v, w) => rest.inc(w, v));
  const pooled = new Counter();
  mine.forEach((v, w) => pooled.inc(w, v)); rest.forEach((v, w) => pooled.inc(w, v));
  const N = pooled.total() || 1, ni = mine.total() || 1, nj = rest.total() || 1;
  const out = [];
  for (const [w, yi] of mine) {
    if (yi < minCount) continue;
    const yj = rest.g(w), aw = a0 * pooled.g(w) / N;
    const d = Math.log((yi + aw) / (ni + a0 - yi - aw)) - Math.log((yj + aw) / (nj + a0 - yj - aw));
    const z = d / Math.sqrt(1 / (yi + aw) + 1 / (yj + aw));
    out.push([w, z, yi]);
  }
  return out.sort((a, b) => b[1] - a[1]);
}
function characteristic(R, sid, lemma, n = 10) {
  const bp = Object.fromEntries(R.people.map(s => [s, wordView(R.wordsBy[s], lemma)]));
  return logOdds(bp, sid).filter(x => x[1] > 1.96 && x[0].length > 2).slice(0, n);
}

// Мера сходства словаря (Жаккар) по самым частым словам каждого.
function jaccard(a, b) { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return u ? i / u : 0; }
function cosine(c1, c2) {
  let dot = 0, n1 = 0, n2 = 0;
  const t1 = c1.total() || 1, t2 = c2.total() || 1;
  for (const [w, v] of c1) { const x = v / t1; n1 += x * x; const y = c2.g(w) / t2; dot += x * y; }
  for (const v of c2.values()) { const y = v / t2; n2 += y * y; }
  return n1 && n2 ? dot / Math.sqrt(n1 * n2) : 0;
}
function topSet(counter, n) { return new Set(counter.most(n).map(x => x[0])); }

// 4.3 Синхронность. Это сходство словаря и манеры письма — не психологическая совместимость.
function synchrony(R, lemma) {
  if (R.people.length < 2) return null;
  const [a, b] = R.people;
  const A = wordView(R.wordsBy[a], lemma), B = wordView(R.wordsBy[b], lemma);
  if (A.total() < 200 || B.total() < 200) return { lowData: true };
  const jac = jaccard(topSet(A, 200), topSet(B, 200));
  const cos = cosine(A, B);
  const shared = [...topSet(A, 200)].filter(w => topSet(B, 200).has(w));
  const ratio = (x, y) => (Math.max(x, y) ? Math.min(x, y) / Math.max(x, y) : 1);
  const Pa = R.pp[a], Pb = R.pp[b];
  const style = {
    length: ratio(Pa.avg_words, Pb.avg_words),
    emoji: ratio(Pa.emoji / Math.max(Pa.msgs, 1), Pb.emoji / Math.max(Pb.msgs, 1)),
    laugh: ratio(Pa.laugh_msgs / Math.max(Pa.msgs, 1), Pb.laugh_msgs / Math.max(Pb.msgs, 1)),
    questions: ratio(Pa.questions / Math.max(Pa.msgs, 1), Pb.questions / Math.max(Pb.msgs, 1)),
  };
  const hourA = R.hours[a], hourB = R.hours[b];
  const hourSim = cosine(new Counter(hourA.map((v, i) => [i, v])), new Counter(hourB.map((v, i) => [i, v])));
  const index = Math.round(100 * (0.35 * jac / 0.6 + 0.25 * cos + 0.2 * mean(Object.values(style)) + 0.2 * hourSim));
  return { jaccard: jac, cosine: cos, shared: shared.slice(0, 30), style, hourSim, index: clamp(index, 0, 100) };
}

// Насколько слово редкое для своего языка: 0 — обычное, до 1 — нет даже среди частых слов.
// Русский — по 12 000 частых слов; en, de, it, es, fr, pt, tr — по 6000; узбекский — по корням частых слов
// (списка частот нет, поэтому незнакомое узбекское слово считается «редким» осторожнее — 0.6).
let FREQ_RANK = null;
function freqRank(l, w) {
  if (!FREQ_RANK) FREQ_RANK = {};
  if (!FREQ_RANK[l]) { const m = FREQ_RANK[l] = new Map(); (FREQ_LISTS[l] || '').split('\n').forEach((x, i) => { x = norm(x.trim()); if (x && !m.has(x)) m.set(x, i + 1); }); }
  return FREQ_RANK[l].get(w) || null;
}
function wordRarity(w) {
  if (RU_WORD.test(w) && !/[ўқғҳ]/.test(w)) {
    const r = ruRank(w) || ruRank(stem(w));
    if (r != null || wordLang(w) !== 'uz-cyrl') return r == null ? 1 : r > 6000 ? 0.6 : r > 3000 ? 0.3 : 0;
  }
  const l = wordLang(w);
  if (l === 'uz-latn' || l === 'uz-cyrl') {
    const D = langDict(), SS = stemSets();
    const common = l === 'uz-latn' ? D.uzLat.has(uzFoldLat(w)) || SS['uz-latn'].has(stemUzLat(w)) : D.uzCyr.has(uzFoldCyr(w)) || SS['uz-cyrl'].has(stemUzCyr(w));
    return common ? 0 : 0.6;
  }
  if (l === 'ru-latn' || l === 'kk') return 0;
  if (l && FREQ_LISTS[l]) { const r = freqRank(l, w); return r == null ? 0.8 : r > 3000 ? 0.3 : 0; }
  return /\p{L}/u.test(w) ? 0.8 : 0;
}

// 4.2 Язык пары: слова и выражения, которые оба используют часто и которые редки для своего языка.
// Мы не утверждаем, что слова придуманы вами, — только что у вас они встречаются заметно чаще обычного.
function coupleLanguage(R, lemma) {
  if (R.people.length < 2) return null;
  const [a, b] = R.people;
  const A = wordView(R.wordsBy[a], lemma), B = wordView(R.wordsBy[b], lemma);
  const rows = [];
  for (const [w, ca] of A) {
    const cb = B.g(w);
    if (ca < 3 || cb < 3 || w.length < 3 || /^\d+$/.test(w)) continue;
    const rarity = wordRarity(w);
    if (!rarity) continue;
    rows.push({ w, a: ca, b: cb, n: ca + cb, rarity, score: Math.log(1 + Math.min(ca, cb)) * rarity });
  }
  rows.sort((x, y) => y.score - x.score);
  const phr = R.phrases.filter(([ph]) => { const by = R.phraseBy[ph]; return by && by.g(a) >= 2 && by.g(b) >= 2; }).slice(0, 8)
    .map(([ph, c]) => ({ w: ph, n: c, a: R.phraseBy[ph].g(a), b: R.phraseBy[ph].g(b) }));
  const cute = new Counter(); R.cuteBy[a].forEach((v, k) => { if (R.cuteBy[b].g(k)) cute.set(k, v + R.cuteBy[b].g(k)); });
  return { words: rows.slice(0, 12), phrases: phr, cute: cute.most(6) };
}

// 4.1 Речевой отпечаток.
const ARCHETYPES = [
  ['avg', 'Рассказчик', 'Пишет длинно и подробно'],
  ['burst', 'Серийный отправитель', 'Пишет короткими сообщениями подряд'],
  ['night', 'Ночной собеседник', 'Чаще остальных пишет после полуночи'],
  ['emoji', 'Мастер эмодзи', 'Больше всех эмодзи на сообщение'],
  ['laugh', 'Главный по смеху', 'Чаще смеётся в сообщениях'],
  ['q', 'Любопытный', 'Больше всех вопросов'],
  ['voice', 'Голос чата', 'Больше всех голосовых'],
  ['cute', 'Самый ласковый', 'Больше всех ласковых слов'],
  ['first', 'Инициатор', 'Чаще начинает разговор'],
  ['fast', 'Молниеносный', 'Отвечает быстрее всех'],
];
function fingerprints(R, lemma) {
  const per = {};
  const idx = s => {
    const P = R.pp[s], n = Math.max(P.msgs, 1), rt = median(R.replyTimes[s]);
    return { avg: P.avg_words, burst: median(R.turnLen[s]) || 1, night: P.night / n, emoji: P.emoji / n, laugh: P.laugh_msgs / n, q: P.questions / n,
      voice: (P.media_voice_message + P.media_video_message) / n, cute: P.cute / n, first: R.convStart.g(s) / Math.max(R.convs.length, 1), fast: rt ? 1 / rt : 0 };
  };
  const ix = Object.fromEntries(R.people.map(s => [s, idx(s)]));
  for (const s of R.people) {
    const P = R.pp[s], PU = R.punct[s], n = Math.max(P.text_msgs, 1);
    // архетип — показатель, где человек сильнее всего отличается от среднего по чату
    let best = null;
    for (const [k, name, why] of ARCHETYPES) {
      const vals = R.people.map(x => ix[x][k]); const avg = mean(vals) || 0;
      if (!avg || P.msgs < 30) continue;
      const rel = ix[s][k] / avg;
      if (!best || rel > best.rel) best = { k, name, why, rel };
    }
    const laughStyle = R.laughBy[s].most(1)[0];
    per[s] = {
      sid: s, archetype: best && best.rel > 1.05 ? best : null,
      avgWords: P.avg_words, medianWords: P.median_words, longest: maxOf(R.lenBy[s], 0),
      burst: median(R.turnLen[s]) || 1, maxBurst: maxOf(R.turnLen[s], 0),
      emoji: R.emojiBy[s].most(3), greeting: R.greetBy[s].most(1)[0] || null, agree: R.agreeBy[s].most(1)[0] || null,
      opener: R.openerBy[s].most(1)[0] || null, filler: R.fillerBy[s].most(1)[0] || null, laugh: laughStyle || null,
      words: characteristic(R, s, lemma, 6),
      punct: { brackets: PU.brackets / n * 100, dots: PU.dots / n * 100, excl: PU.excl / n * 100, q: PU.q / n * 100, end: PU.endPunct / n, lower: P.lower / n },
      peakHour: R.hours[s].indexOf(Math.max(...R.hours[s])),
      reply: median(R.replyTimes[s]),
      voiceShare: (P.media_voice_message || 0) / Math.max(P.msgs, 1),
    };
  }
  return per;
}
