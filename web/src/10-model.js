// ═══════════════════════════ Report Model ═══════════════════════════
// Единая модель отчёта: агрегаты + производная аналитика + отображаемые имена.
// Строится один раз после анализа; смена палитры/порядка/формата её не пересчитывает.
// Переключатель лемм и обезличивание пересобирают только производные части (быстро, без прохода по переписке).

function displayNames(R, anon) {
  const out = {};
  R.people.forEach((s, i) => {
    const n = R.names[s] || s;
    if (s === R.OTHER) out[s] = n;
    else if (anon === 'generic') out[s] = `Участник ${i + 1}`;
    else if (anon === 'initials') out[s] = (first(n.trim()) || '?').toUpperCase() + '.';
    else out[s] = n;
  });
  return out;
}

function buildModel(R, cfg = {}) {
  const t0 = Date.now();
  const names = displayNames(R, cfg.anon);
  const people = R.people, main = people.filter(s => s !== R.OTHER);
  const yS = dYear(R.start), yE = dYear(R.end);
  const yearLbl = yS === yE ? String(yS) : `${yS}–${yE}`;
  const quotes = cfg.quotes !== false && cfg.anon !== 'generic';
  const metrics = (cfg.metrics || []).map(d => { try { return computeMetric(R, d); } catch (e) { return null; } }).filter(Boolean);
  const M = {
    R, cfg, names, people, main, two: main.length >= 2, group: R.group, yearLbl, quotes, lemma: !!cfg.lemma,
    title: cfg.title || (main.length > 3 && R.chatName && cfg.anon === 'none' ? R.chatName.toLowerCase() : main.length > 3 ? main.slice(0, 2).map(s => names[s].toLowerCase()).join(' + ') + ` + ещё ${main.length - 2}` : main.map(s => names[s].toLowerCase()).join(' + ')),
    final: cfg.final || 'спасибо, что ты есть',
    pidx: Object.fromEntries(people.map((s, i) => [s, i])),
    fp: fingerprints(R, cfg.lemma), sync: synchrony(R, cfg.lemma), couple: coupleLanguage(R, cfg.lemma),
    evo: evolution(R, 'month'), topics: topicsSummary(R), emo: emotionPalette(R), tl: timeline(R), scale: scale(R),
    cmp: comparePeriods(R), metrics, mem: memories(R, { hidden: cfg.hidden, today: cfg.today }), lang: languageSummary(R),
    words: null,
  };
  const wv = Object.fromEntries(people.map(s => [s, wordView(R.wordsBy[s], cfg.lemma)]));
  const tot = new Counter(); people.forEach(s => wv[s].forEach((c, w) => tot.inc(w, c)));
  M.words = { by: wv, total: tot };
  M.ms = Date.now() - t0;
  return M;
}

// Агрегаты для экспорта в JSON — без текста переписки (цитаты только если разрешены).
function modelJSON(M) {
  const R = M.R, nm = s => M.names[s];
  const per = s => { const P = R.pp[s]; const o = {}; for (const k of Object.keys(P)) if (typeof P[k] === 'number') o[k] = P[k]; return o; };
  return {
    generator: 'Between Us', version: APP_VERSION, created: new Date().toISOString(),
    period: { from: isoDay(R.start), to: isoDay(R.end), days: R.daysTotal, dayStartHour: R.opt.dayStart, timeZone: R.opt.tz || 'export' },
    totals: { messages: R.total, forwardsExcluded: R.totalFwd, silentDays: R.silent.length, calls: R.calls.count, callSeconds: R.calls.dur },
    people: M.people.map(s => ({ name: nm(s), ...per(s), firstOfDay: R.firstCnt.g(s), wonDays: R.winCnt.g(s), grammar: { score: R.grammar[s].score, errorsPer1000: R.grammar[s].err_per1000, byCategoryPer1000: R.grammar[s].cat_per1000, slangPer1000: R.grammar[s].slang_per1000 }, topWords: M.words.by[s].most(20) })),
    months: M.evo.map(e => ({ month: e.label, days: e.days, partial: e.partial, totals: e.total, perDay: e.perDay })),
    topWords: M.words.total.most(50), phrases: R.phrases.slice(0, 30), topics: M.topics.rows.map(r => ({ topic: r.k, messages: r.n })),
    emotions: M.emo.rows.map(r => ({ emotion: r.k, markers: r.n, share: r.share })), scale: M.scale.rows.map(r => ({ label: r.label, value: r.v, formula: r.formula })),
    languages: M.lang && {
      share: M.lang.rows.map(r => ({ language: r.l, name: langName(r.l), messages: r.n, share: r.share })), undetermined: M.lang.und, mixedMessages: M.lang.mixed,
      byPerson: M.people.map(s => ({ name: nm(s), languages: M.lang.per[s].rows.map(r => ({ language: r.l, messages: r.n, share: r.share })), switches: M.lang.per[s].switches, echo: M.lang.per[s].echo })),
      love: M.lang.love.map(r => ({ language: r.l, confessions: r.n })),
    },
    synchrony: M.sync, customMetrics: M.metrics.map(m => ({ name: m.def.name, total: m.total, per: Object.fromEntries(Object.entries(m.vals).map(([s, v]) => [nm(s), v])) })),
    note: 'Только агрегаты. Текст переписки не включён.',
  };
}
