// ═══════════════════════════ Custom Metrics ═══════════════════════════
// Свои метрики: слова, фразы, эмодзи или регулярное выражение. Хранятся только определения
// (никакого текста переписки), их можно экспортировать и импортировать JSON-файлом.

const METRIC_KINDS = { words: 'Слова (с любыми окончаниями)', phrase: 'Точные фразы', emoji: 'Эмодзи', regex: 'Регулярное выражение' };
const METRIC_NORMS = { abs: 'Всего', per1000: 'На 1000 слов', perMsg: '% сообщений' };
const METRIC_EXAMPLES = [
  { id: 'm-sorry', name: 'Извинения', kind: 'words', terms: 'прости, извини, сорри', count: 'messages', norm: 'abs' },
  { id: 'm-food', name: 'Разговоры о еде', kind: 'words', terms: 'пицца, суши, ужин, кофе, есть хочу', count: 'messages', norm: 'abs' },
  { id: 'm-goodnight', name: 'Спокойной ночи', kind: 'phrase', terms: 'спокойной ночи, сладких снов', count: 'occurrences', norm: 'abs' },
];

function metricMatcher(def) {
  const terms = String(def.terms || '').split(/[,\n]+/).map(s => s.trim()).filter(Boolean).slice(0, 60);
  if (!terms.length) throw new Error('Добавьте хотя бы одно слово.');
  if (def.kind === 'emoji') { const set = new Set(terms.flatMap(t => emojis(t).map(first))); return text => emojis(text).filter(e => set.has(first(e))).length; }
  let src;
  if (def.kind === 'regex') {
    if (terms.join('|').length > 300) throw new Error('Слишком длинное выражение.');
    src = terms.join('|');
  } else if (def.kind === 'phrase') {
    src = terms.map(t => reEsc(norm(t))).join('|');
  } else {
    // слово + любые окончания: «пицца» → «пицц\w*»
    src = terms.map(t => { t = norm(t); const s = /^[а-я]+$/.test(t) && t.length > 4 ? stem(t) : t; return reEsc(s) + (s !== t || t.length > 4 ? '\\p{L}*' : ''); }).join('|');
  }
  let re;
  try { re = new RegExp(`${NL}(?:${src})${NR}`, 'giu'); } catch (e) { throw new Error('Ошибка в выражении: ' + e.message); }
  return text => count(norm(text), re);
}

function computeMetric(R, def) {
  const f = metricMatcher(def);
  const per = Object.fromEntries(R.people.map(s => [s, 0])), byMonth = new Counter(), msgsWith = Object.fromEntries(R.people.map(s => [s, 0]));
  let first = null;
  for (const m of R.real) {
    if (!m.text) continue;
    const n = f(m.text);
    if (!n) continue;
    const v = def.count === 'messages' ? 1 : n;
    per[m.sid] += v; msgsWith[m.sid] += 1; byMonth.inc(monthKey(m.day), v);
    if (!first) first = { t: m.t, sid: m.sid };
  }
  const value = s => {
    const P = R.pp[s];
    if (def.norm === 'per1000') return per[s] / Math.max(P.words, 1) * 1000;
    if (def.norm === 'perMsg') return msgsWith[s] / Math.max(P.text_msgs, 1) * 100;
    return per[s];
  };
  const vals = Object.fromEntries(R.people.map(s => [s, value(s)]));
  const total = sum(Object.values(per));
  return { def, per, vals, total, byMonth: [...byMonth].sort((a, b) => a[0] - b[0]), first, leader: leaderOf(vals) };
}

// Лидер по показателю с учётом ничьей и недостатка данных.
function leaderOf(vals, minTotal = 1) {
  const e = Object.entries(vals).filter(([s]) => s !== '__other').sort((a, b) => b[1] - a[1]);
  if (!e.length || sum(e.map(x => x[1])) < minTotal) return { sid: null, low: true };
  if (e.length > 1 && Math.abs(e[0][1] - e[1][1]) <= Math.max(Math.abs(e[0][1]) * 0.02, 1e-9)) return { sid: null, tie: true, a: e[0], b: e[1] };
  return { sid: e[0][0], v: e[0][1], second: e[1] ? e[1][1] : null, ratio: e[1] && e[1][1] ? e[0][1] / e[1][1] : null };
}

function validateMetricDef(d) {
  if (!d || typeof d !== 'object') return null;
  const out = {
    id: String(d.id || 'm-' + Math.random().toString(36).slice(2, 8)).slice(0, 40),
    name: String(d.name || 'Моя метрика').slice(0, 60),
    kind: METRIC_KINDS[d.kind] ? d.kind : 'words',
    terms: String(d.terms || '').slice(0, 1000),
    count: d.count === 'messages' ? 'messages' : 'occurrences',
    norm: METRIC_NORMS[d.norm] ? d.norm : 'abs',
    frame: d.frame !== false,
  };
  try { metricMatcher(out); } catch (e) { return null; }
  return out;
}
