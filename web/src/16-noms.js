// ═══════════════════════════ Номинации ═══════════════════════════
// Каждая номинация — формула над статистикой участника. При равенстве награда делится.
// Если у всех ноль или данных нет (источник не сообщает) — номинация не выдаётся.
// Формулы описаны в docs/formulas.md; формулировки дружелюбные, без оценок характера.

const PER = (a, b) => (b ? a / b : 0);
const NOM_RIT = Object.fromEntries([['thanks', 'спасибо'], ['sorry', 'прости'], ['morning', 'доброе утро'], ['night', 'спокойной ночи']]
  .map(([k, r]) => [k, new RegExp(`${NL}(?:${RITUALS[r]})${NR}`, 'iu')]));
const NOMS = [
  ['chatterbox', 'Голос чата', 'больше всех сообщений', p => p.msgs, v => fmt(v) + ' сообщ.'],
  ['wordsmith', 'Мастер слова', 'больше всех слов', p => p.words, v => fmt(v) + ' слов'],
  ['novelist', 'Романист', 'самая большая средняя длина сообщения (от 50 сообщений)', p => p.msgs >= 50 ? p.avgLen : 0, v => f1(v) + ' слова в среднем'],
  ['laconic', 'Краткость — сестра таланта', 'самая короткая средняя длина (от 50 сообщений)', p => p.msgs >= 50 && p.avgLen ? 1 / p.avgLen : 0, v => f1(1 / v) + ' слова в среднем'],
  ['icebreaker', 'Ледокол', 'чаще всех начинает разговор после паузы', p => p.starts, v => fmt(v) + ' разговоров'],
  ['nightowl', 'Ночной дозор', 'больше всех сообщений с 00:00 до 05:00', p => p.night, v => fmt(v) + ' ночных'],
  ['curious', 'Почемучка', 'больше всех вопросов', p => p.q, v => fmt(v) + ' вопросов'],
  ['laugh', 'Смехотрон', 'больше всех сообщений со смехом', p => p.laugh, v => fmt(v) + ' раз'],
  ['emoji', 'Эмодзи-художник', 'больше всех эмодзи', p => p.emoji, v => fmt(v) + ' эмодзи'],
  ['sticker', 'Стикерный магнат', 'больше всех стикеров', p => p.stickers, v => fmt(v) + ' стикеров'],
  ['photo', 'Фотокорреспондент', 'больше всех медиа', p => p.media, v => fmt(v) + ' медиа'],
  ['podcast', 'Подкастер', 'больше всех голосовых', p => p.voice, v => fmt(v) + ' голосовых'],
  ['linker', 'Курьер ссылок', 'больше всех ссылок', p => p.links, v => fmt(v) + ' ссылок'],
  ['marathon', 'Марафонец', 'больше всех активных дней', p => p.activeDays, v => fmt(v) + ' дней'],
  ['longread', 'Лонгрид года', 'самое длинное сообщение', p => p.longest, v => fmt(v) + ' символов'],
  ['replier', 'Отвечает по делу', 'больше всех ответов через «Ответить»', p => p.repliesGave, v => fmt(v) + ' ответов', 'reply'],
  ['magnet', 'Магнит для ответов', 'на сообщения больше всех отвечают через «Ответить»', p => p.repliesGot, v => fmt(v) + ' ответов', 'reply'],
  ['reacted', 'Любимец реакций', 'больше всех реакций на свои сообщения', p => p.reactGot, v => fmt(v) + ' реакций', 'react'],
  ['nicknamer', 'Мастер прозвищ', 'чаще всех обращается по-дружески: «бро», «подруга», «легенда»…', p => p.nick.total(), v => fmt(v) + ' обращений'],
  ['early', 'Ранняя пташка', 'больше всех сообщений с 5 до 9 утра', (p, x) => x.early.g(p.sid), v => fmt(v) + ' утренних'],
  ['weekend', 'Душа выходных', 'больше всех сообщений в субботу и воскресенье', (p, x) => x.weekend.g(p.sid), v => fmt(v) + ' сообщ.'],
  ['monday', 'Понедельник — день тяжёлый, но не для него', 'больше всех сообщений в понедельник', (p, x) => x.monday.g(p.sid), v => fmt(v) + ' сообщ.'],
  ['flash', 'Молния', 'самый быстрый медианный ответ (от 20 ответов)', (p, x) => x.fast.has(p.sid) ? 1 / Math.max(1, x.fast.get(p.sid)) : 0, v => fmtDur(Math.round(1 / v))],
  ['series', 'Пулемётчик', 'самая длинная серия сообщений подряд', (p, x) => x.burst.g(p.sid), v => fmt(v) + ' подряд'],
  ['caps', 'КАПС-ЛОК', 'больше всех сообщений целиком заглавными', (p, x) => x.caps.g(p.sid), v => fmt(v) + ' сообщ.'],
  ['exclaim', 'Восклицатель!', 'больше всех «!»', (p, x) => x.excl.g(p.sid), v => fmt(v) + ' «!»'],
  ['dots', 'Многоточие…', 'больше всех «…» и «...»', (p, x) => x.dots.g(p.sid), v => fmt(v) + ' раз'],
  ['brackets', 'Человек-скобочка', 'больше всех «)» и «))»', (p, x) => x.brk.g(p.sid), v => fmt(v) + ' раз'],
  ['support', 'Плечо поддержки', 'больше всех слов поддержки: «держись», «я рядом», «горжусь тобой»', (p, x) => x.F.support.g(p.sid), v => fmt(v) + ' раз'],
  ['planner', 'Организатор', 'чаще всех предлагает встретиться', (p, x) => x.F.plans.propose.g(p.sid), v => fmt(v) + ' предложений'],
  ['memory', 'Хранитель воспоминаний', 'чаще всех пишет «а помнишь…»', (p, x) => x.mem.g(p.sid), v => fmt(v) + ' раз'],
  ['advisor', 'Советник', 'чаще всех советует', (p, x) => x.F.advice.g(p.sid), v => fmt(v) + ' советов'],
  ['newsroom', 'Новостное агентство', 'чаще всех приносит новости: «прикинь», «представляешь»', (p, x) => x.F.news.g(p.sid), v => fmt(v) + ' новостей'],
  ['storyteller', 'Рассказчик', 'больше всех сообщений длиннее 400 символов', (p, x) => x.F.stories.g(p.sid), v => fmt(v) + ' историй'],
  ['thanks', 'Спасибо, что ты есть', 'чаще всех благодарит', (p, x) => x.thanks.g(p.sid), v => fmt(v) + ' «спасибо»'],
  ['sorry', 'Дипломат', 'чаще всех извиняется', (p, x) => x.sorry.g(p.sid), v => fmt(v) + ' раз'],
  ['greeter', 'Доброе утро!', 'чаще всех желает доброго утра', (p, x) => x.morning.g(p.sid), v => fmt(v) + ' раз'],
  ['goodnight', 'Спокойной ночи', 'чаще всех желает спокойной ночи', (p, x) => x.night.g(p.sid), v => fmt(v) + ' раз'],
  ['edit', 'Перфекционист', 'больше всех исправленных сообщений', (p, x) => x.edited.g(p.sid), v => fmt(v) + ' правок'],
  ['vocab', 'Словарный запас', 'больше всех разных слов', (p, x) => x.vocab.g(p.sid), v => fmt(v) + ' разных слов'],
  ['comeback', 'Возвращение года', 'самая долгая пауза перед новым сообщением — и всё-таки вернулся', (p, x) => x.back.g(p.sid), v => fmtDur(v * 86400)],
  ['loyal', 'Постоянство', 'самый ровный: больше всех месяцев с сообщениями', (p, x) => x.monthsActive.g(p.sid), v => fmt(v) + ' мес.'],
  ['multi', 'Многостаночник', 'пишет на большем числе платформ', (p, x) => x.platsBy.has(p.sid) ? x.platsBy.get(p.sid).size : 0, v => fmt(v) + ' платформ', null, 2],
  // языки — только если в переписке хотя бы два заметных языка
  ['polyglot', 'Полиглот', 'пишет на большем числе языков (от 20 сообщений и 3% своих сообщений на каждом)', (p, x) => x.nLangs.g(p.sid), v => fmt(v) + ' ' + plural(v, ['язык', 'языка', 'языков']), 'lang'],
  ['switcher', 'Переключатель', 'чаще всех меняет язык от сообщения к сообщению', (p, x) => (x.lswitch.g(p.sid) >= 10 ? x.lswitch.g(p.sid) : 0), v => fmt(v) + ' переключений', 'lang'],
];

function nominations(parsed, R, social, hidden = []) {
  const msgs = socialReal(parsed, R);
  const C = () => new Counter();
  const x = { early: C(), weekend: C(), monday: C(), burst: C(), caps: C(), excl: C(), dots: C(), brk: C(), mem: C(), thanks: C(), sorry: C(), morning: C(), night: C(), edited: C(), vocab: C(), back: C(), monthsActive: C(), fast: new Map(), platsBy: new Map(), F: social.friend };
  const vocab = new Map(), months = new Map(), lastDay = new Map(), rt = new Map();
  const langBy = new Map(), lastLg = new Map(), langTot = new Counter(); x.lswitch = C(); x.nLangs = C();
  let run = 0, prev = null;
  for (const m of msgs) {
    const s = m.sid, h = new Date(m.t).getUTCHours(), wd = dWeekday(m.day), tx = m.text;
    if (h >= 5 && h < 9) x.early.inc(s);
    if (wd >= 5) x.weekend.inc(s); if (wd === 0) x.monday.inc(s);
    run = prev && prev.sid === s && prev.cv === m.cv ? run + 1 : 1; if (run > x.burst.g(s)) x.burst.set(s, run);
    if (tx.length >= 6 && /\p{Lu}/u.test(tx) && tx === tx.toUpperCase() && /\p{L}{3}/u.test(tx)) x.caps.inc(s);
    x.excl.inc(s, count(tx, /!/g)); x.dots.inc(s, count(tx, /\.\.\.|…/g)); x.brk.inc(s, count(tx, SMILE_BRACKET_RE));
    if (MEMORY_RE.test(tx)) x.mem.inc(s);
    // «спасибо», «прости», «доброе утро», «спокойной ночи» — на всех языках словаря ритуалов
    const lowTx = norm(tx);
    if (NOM_RIT.thanks.test(lowTx)) x.thanks.inc(s);
    if (NOM_RIT.sorry.test(lowTx)) x.sorry.inc(s);
    if (NOM_RIT.morning.test(lowTx)) x.morning.inc(s);
    if (NOM_RIT.night.test(lowTx)) x.night.inc(s);
    if (m.edited) x.edited.inc(s);
    if (!vocab.has(s)) vocab.set(s, new Set()); const vs = vocab.get(s); for (const w of m.toks) if (vs.size < 200000) vs.add(w);
    if (!months.has(s)) months.set(s, new Set()); months.get(s).add(monthKey(m.day));
    if (lastDay.has(s)) { const g = m.day - lastDay.get(s); if (g > x.back.g(s)) x.back.set(s, g); } lastDay.set(s, m.day);
    if (prev && prev.cv === m.cv && prev.sid !== s && m.t - prev.t <= 6 * HOUR) { if (!rt.has(s)) rt.set(s, []); rt.get(s).push((m.t - prev.t) / 1000); }
    if (!x.platsBy.has(s)) x.platsBy.set(s, new Set()); x.platsBy.get(s).add(m.plat);
    const lg = langOf(m).lang;
    if (lg !== 'und') {
      if (!langBy.has(s)) langBy.set(s, new Counter()); langBy.get(s).inc(lg); langTot.inc(lg);
      if (lastLg.has(s) && lastLg.get(s) !== lg) x.lswitch.inc(s); lastLg.set(s, lg);
    }
    prev = m;
  }
  vocab.forEach((v, s) => x.vocab.set(s, v.size)); months.forEach((v, s) => x.monthsActive.set(s, v.size));
  rt.forEach((a, s) => { if (a.length >= 20) x.fast.set(s, median(a)); });
  const lt = langTot.total();
  x.multiLang = langTot.most().filter(([, n]) => n >= 20 && n / lt >= 0.03).length >= 2;
  langBy.forEach((c, s) => { const k = c.total(); x.nLangs.set(s, c.most().filter(([, n]) => n >= 20 && n / k >= 0.03).length); });
  x.back.forEach((v, s) => { if (v < 30) x.back.set(s, 0); });
  const list = social.group.list.filter(p => p.sid !== 'unknown' && p.sid !== '__svc');
  const out = [];
  for (const [id, title, formula, f, show, need, minPeople] of NOMS) {
    if (hidden.includes(id)) continue;
    if (need === 'reply' && !social.inter.has.reply) continue;
    if (need === 'react' && !social.inter.has.react) continue;
    if (id === 'multi' && !social.multiPlat) continue;
    if (need === 'lang' && !x.multiLang) continue;
    const L = leaders(list, p => f(p, x) || 0, 1e-9);
    if (!L.who.length || L.who.length === list.length && list.length > 1) continue; // у всех поровну — не номинация
    if (L.who.length > 3) continue;
    out.push({ id, title, formula, who: L.who.map(p => p.sid), value: show(L.v), tie: L.who.length > 1 });
  }
  return out;
}
