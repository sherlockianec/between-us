// ═══════════════════════════ Quiz ═══════════════════════════
// Викторина по реальным данным переписки. Вопросы строятся детерминированно из seed — повтор даёт тот же набор.
// Цитаты с телефонами, адресами, ссылками, паролями и длинными числами не используются без явного согласия.

const QUIZ_MODES = { mixed: 'Всё подряд', who: 'Кто это сказал?', numbers: 'Угадай число', words: 'Слова и привычки' };
const QUIZ_LEVELS = { easy: 'Легко', normal: 'Нормально', hard: 'Сложно' };

function numOptions(r, ans, level, fmtF = fmt) {
  const spread = level === 'hard' ? [0.12, 0.25] : level === 'easy' ? [0.45, 0.9] : [0.25, 0.5];
  const nice = v => Math.max(0, Math.round(v));
  const set = new Set([ans]); let guard = 0;
  while (set.size < (level === 'easy' ? 3 : 4) && guard++ < 50) {
    const k = spread[0] + r() * (spread[1] - spread[0]);
    const v = nice(r() < 0.5 ? ans * (1 - k) : ans * (1 + k));
    if (v !== ans && v >= 0) set.add(v);
  }
  const opts = shuffle(r, [...set]);
  return { options: opts.map(fmtF), answer: opts.indexOf(ans) };
}
function choiceOptions(r, ans, pool, level) {
  const n = level === 'easy' ? 3 : 4;
  const others = shuffle(r, [...new Set(pool.filter(x => x !== ans))]).slice(0, n - 1);
  const opts = shuffle(r, [ans, ...others]);
  return { options: opts, answer: opts.indexOf(ans) };
}

function generateQuiz(R, opt = {}) {
  const mode = opt.mode || 'mixed', level = opt.level || 'normal', N = opt.count || 10;
  const r = rng(opt.seed || 1), hidden = new Set(opt.hidden || []);
  const people = R.people.filter(s => s !== R.OTHER), nm = s => R.names[s];
  const Q = { who: [], numbers: [], words: [] };
  const add = (kind, q) => Q[kind].push(q);

  // «Кто это сказал?»
  if (people.length >= 2 && opt.quotes !== false) {
    const cand = [];
    for (let tries = 0; tries < 4000 && cand.length < 40; tries++) {
      const m = R.real[Math.floor(r() * R.real.length)];
      if (!m || m.sid === R.OTHER || hidden.has(m.id) || m.fwd) continue;
      const n = m.toks.length; if (n < (level === 'hard' ? 3 : 5) || n > 28) continue;
      if (!opt.allowSensitive && SENSITIVE_RE.test(m.text)) continue;
      if (cand.some(c => c.text === m.text)) continue;
      cand.push(m);
    }
    for (const m of cand) {
      const o = choiceOptions(r, nm(m.sid), people.map(nm), level);
      add('who', { type: 'who', q: 'Кто это написал?', quote: snippet(m.text, 180), ...o, explain: `${nm(m.sid)}, ${fdate(m.day, true)} в ${hm(m.t)}.`, id: m.id });
    }
  }
  // Числа
  if (R.total >= 50) add('numbers', { type: 'num', q: 'Сколько сообщений вы написали друг другу за период?', ...numOptions(r, R.total, level), explain: `Ровно ${fmt(R.total)} — без репостов.` });
  const love = sum(people.map(s => R.pp[s].love_msgs));
  if (love >= 5) add('numbers', { type: 'num', q: 'Сколько сообщений с признанием в любви?', ...numOptions(r, love, level), explain: `${fmt(love)}. Считаются «люблю тебя», «обожаю тебя», «ily» и похожее; «люблю пиццу» — нет.` });
  const laugh = sum(people.map(s => R.pp[s].laugh_msgs));
  if (laugh >= 5) add('numbers', { type: 'num', q: 'Сколько раз вы смеялись в сообщениях («ахах», 😂)?', ...numOptions(r, laugh, level), explain: `${fmt(laugh)} ${plural(laugh, MSGS)} со смехом.` });
  if (R.bestStreak[0] >= 5) add('numbers', { type: 'num', q: 'Самая длинная серия дней подряд с перепиской — сколько дней?', ...numOptions(r, R.bestStreak[0], level), explain: `${R.bestStreak[0]} ${plural(R.bestStreak[0], DAYS)}: с ${fdate(R.bestStreak[1][0], true)} по ${fdate(R.bestStreak[1][1], true)}.` });
  let rec = null; for (const [d, D] of R.byDay) { const n = D.cnt.total(); if (!rec || n > rec[1]) rec = [d, n]; }
  if (rec && rec[1] >= 20) add('numbers', { type: 'num', q: 'Сколько сообщений было в самый болтливый день?', ...numOptions(r, rec[1], level), explain: `${fdate(rec[0], true)} — ${fmt(rec[1])} ${plural(rec[1], MSGS)}.` });
  const allH = Array(24).fill(0); people.forEach(s => R.hours[s].forEach((v, i) => allH[i] += v));
  const ph = allH.indexOf(Math.max(...allH));
  const hOpts = choiceOptions(r, `${pad(ph)}:00`, shuffle(r, [...Array(24).keys()].filter(h => Math.abs(h - ph) >= (level === 'hard' ? 1 : 3))).map(h => `${pad(h)}:00`), level);
  if (R.total >= 100) add('numbers', { type: 'choice', q: 'В какой час вы переписываетесь чаще всего?', ...hOpts, explain: `С ${pad(ph)}:00 до ${pad((ph + 1) % 24)}:00 — ${fmt(allH[ph])} ${plural(allH[ph], MSGS)}.` });
  const mons = [...R.months].map(([mk, M]) => [mk, M.cnt.total()]).sort((a, b) => b[1] - a[1]);
  if (mons.length >= 3) add('numbers', { type: 'choice', q: 'Какой месяц был самым разговорчивым?', ...choiceOptions(r, mkLabel(mons[0][0]), mons.slice(1).map(x => mkLabel(x[0])), level), explain: `${mkLabel(mons[0][0])}: ${fmt(mons[0][1])} ${plural(mons[0][1], MSGS)}.` });
  // Слова и привычки
  if (people.length >= 2) {
    const more = leaderOf(Object.fromEntries(people.map(s => [s, R.pp[s].msgs])));
    if (more.sid) add('words', { type: 'choice', q: 'Кто написал больше сообщений?', ...choiceOptions(r, nm(more.sid), people.map(nm), level), explain: people.map(s => `${nm(s)}: ${fmt(R.pp[s].msgs)}`).join(' · ') });
    const lg = leaderOf(Object.fromEntries(people.map(s => [s, R.pp[s].laugh_msgs / Math.max(R.pp[s].msgs, 1)])));
    if (lg.sid && laugh >= 10) add('words', { type: 'choice', q: 'Кто чаще смеётся в сообщениях?', ...choiceOptions(r, nm(lg.sid), people.map(nm), level), explain: people.map(s => `${nm(s)}: ${pct(R.pp[s].laugh_msgs / Math.max(R.pp[s].msgs, 1) * 100)} сообщений`).join(' · ') });
    if (R.firsts.love) add('words', { type: 'choice', q: 'Кто первым написал «люблю» за этот период?', ...choiceOptions(r, nm(R.firsts.love.sid), people.map(nm), level), explain: `${fdate(R.firsts.love.day, true)}.` });
    const st = leaderOf(Object.fromEntries(people.map(s => [s, R.convStart.g(s)])));
    if (st.sid) add('words', { type: 'choice', q: 'Кто чаще начинает разговор после паузы?', ...choiceOptions(r, nm(st.sid), people.map(nm), level), explain: people.map(s => `${nm(s)}: ${fmt(R.convStart.g(s))}`).join(' · ') });
  }
  for (const s of people) {
    const top = R.wordsBy[s].most(8);
    if (top.length >= 4) {
      // Варианты-«обманки» — только частые слова без цифр: редкое слово из одного сообщения может оказаться паролем или кодом.
      const others = people.filter(x => x !== s).flatMap(x => R.wordsBy[x].most(20).filter(y => y[1] >= 3 && !/\d/.test(y[0]) && !SENSITIVE_RE.test(y[0])).map(y => y[0])).filter(w => !top.slice(0, 3).some(t => t[0] === w));
      const pool = others.length >= 3 ? others : top.slice(3).map(x => x[0]);
      add('words', { type: 'choice', q: `Какое слово чаще всего пишет ${nm(s)}?`, ...choiceOptions(r, top[0][0], pool, level), explain: `«${top[0][0]}» — ${fmt(top[0][1])} ${plural(top[0][1], TIMES)} (без служебных слов).` });
    }
    const em = R.emojiBy[s].most(6);
    if (em.length >= 3 && em[0][1] >= 5) add('words', { type: 'choice', q: `Любимый эмодзи — ${nm(s)}?`, ...choiceOptions(r, em[0][0], [...em.slice(1).map(x => x[0]), '🙂', '😎', '🔥', '👍', '🙈'], level), explain: `${em[0][0]} — ${fmt(em[0][1])} ${plural(em[0][1], TIMES)}.` });
    const cu = R.cuteBy[s].most(5);
    if (cu.length >= 2 && cu[0][1] >= 5) add('words', { type: 'choice', q: `Как ${nm(s)} чаще всего называет собеседника?`, ...choiceOptions(r, cu[0][0], [...cu.slice(1).map(x => x[0]), ...Object.keys(CUTE_WORDS)], level), explain: `«${cu[0][0]}» и похожие формы — ${fmt(cu[0][1])} ${plural(cu[0][1], TIMES)}.` });
  }
  if (R.phrases.length >= 4) add('words', { type: 'choice', q: 'Какая фраза звучала у вас чаще всего?', ...choiceOptions(r, R.phrases[0][0], R.phrases.slice(1, 12).map(x => x[0]), level), explain: `«${R.phrases[0][0]}» — ${fmt(R.phrases[0][1])} ${plural(R.phrases[0][1], TIMES)}.` });

  // Языки — только в многоязычной переписке: в русской этих вопросов нет, и порядок прежних вопросов не меняется.
  const LS = R.lang && languageSummary(R);
  if (LS && LS.multi) {
    const langNames = LANG_LIST.map(langName);
    add('words', { type: 'choice', q: 'На каком языке вы переписываетесь чаще всего?', ...choiceOptions(r, langName(LS.rows[0].l), langNames, level), explain: LS.rows.slice(0, 4).map(x => `${langName(x.l)}: ${pct(x.share * 100)}`).join(' · ') });
    if (people.length >= 2 && LS.switches >= 10) {
      const sw = leaderOf(Object.fromEntries(people.map(s => [s, LS.per[s].switches])));
      if (sw.sid) add('words', { type: 'choice', q: 'Кто чаще переключается с языка на язык?', ...choiceOptions(r, nm(sw.sid), people.map(nm), level), explain: people.map(s => `${nm(s)}: ${fmt(LS.per[s].switches)}`).join(' · ') });
    }
    for (const s of people) {
      const lv = LS.per[s].love.most();
      if (lv.length >= 2 && lv[0][1] >= 3) add('words', { type: 'choice', q: `На каком языке ${nm(s)} чаще говорит «люблю»?`, ...choiceOptions(r, loveLangName(lv[0][0]), [...lv.slice(1).map(x => loveLangName(x[0])), ...langNames], level), explain: lv.slice(0, 4).map(([l, n]) => `${loveLangName(l)}: ${fmt(n)}`).join(' · ') });
    }
  }

  let pool;
  if (mode === 'mixed') {
    pool = [];
    const lists = [shuffle(r, Q.words), shuffle(r, Q.numbers), shuffle(r, Q.who)];
    while (pool.length < N && lists.some(l => l.length)) for (const l of lists) if (l.length && pool.length < N) pool.push(l.shift());
  } else pool = shuffle(r, Q[mode] || []).slice(0, N);
  return pool;
}

// Состояние игры: 1–2 игрока по очереди, очки, итог.
function quizState(questions, players) {
  return { questions, players: players.map(n => ({ name: n, score: 0 })), i: 0, turn: 0, answered: null, history: [] };
}
function quizAnswer(S, choice) {
  const q = S.questions[S.i];
  if (!q || S.answered != null) return S;
  const ok = choice === q.answer;
  const P = S.players[S.turn];
  if (ok) P.score += 1;
  S.answered = choice; S.history.push({ i: S.i, player: S.turn, ok });
  return S;
}
function quizNext(S) {
  S.i += 1; S.answered = null;
  if (S.players.length > 1) S.turn = (S.turn + 1) % S.players.length;
  return S;
}
