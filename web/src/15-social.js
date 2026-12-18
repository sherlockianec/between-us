// ═══════════════════════════ Социальная аналитика v2.1 ═══════════════════════════
// Работает на сообщениях выбранного режима (scopeMessages) без ограничения числа участников.
// Отсутствие данных в экспорте ≠ отсутствие общения: всё, чего источник не сообщает, помечается «нет данных».

const NO_DATA = 'нет данных';

// ── словари дружбы (подбираются по началу слова; свой словарь добавляется в настройках) ──
const NICKNAMES = words(`бро братан братишк брат братец братух братиш братик бро-бро бэби
  подруг подружк подруж дружище дружок дружбан друже кореш корефан мать мамк систер сис сестрен
  легенд красотк красавиц красавчик душнил босс шеф дед дедул пупс пупсик котик кот котёнок котенок зай зайк зайчик
  солнц солнышк малыш малышк родн родненьк дорог дорогуш милаш милашк лапочк лапуш чувак чувих старик старушк
  гений умничк умница зверюг тигр звезд звездочк булочк пирожок кис кисуль`);
// Обращения на других языках: целое слово (окончания не угадываем, чтобы «bro» не превращался в «broken»).
const NICKNAMES_INTL = words(`bro bruh brother dude buddy bestie babe sister girlie legend digga dicker bruder kumpel schatz
  fratello frate amico amica tesoro bello bella do'stim dostim do'stginam jo'ra jora jo'rajon oshna og'ayni ogayni
  akajon opajon ukajon jigar jigarim jonim azizim дўстим дўстгинам жўра жўражон ошна оғайни акажон опажон укажон
  жигар жигарим жоним азизим amigo amiga hermano hermana tío mec frérot kanka kanki abla kardeş`);
const NICK_RE = new RegExp(apos(`${NL}(?:(${NICKNAMES.map(reEsc).join('|')})[а-яё]{0,4}|(${NICKNAMES_INTL.map(reEsc).join('|')})(?:s|z|ie|jon|im|ginam|чик)?)${NR}`), 'giu');
const SUPPORT_RE = new RegExp(apos(NL + String.raw`(держись|ты справишься|у тебя (всё|все) получится|я с тобой|я рядом|я горжусь тобой|горжусь тобой|ты молодец|ты лучш(ая|ий)|обнимаю|обнял[аи]?|не переживай|не расстраивайся|всё будет хорошо|все будет хорошо|верю в тебя|если что[- ]пиши|могу чем[- ]то помочь|чем помочь|выздоравливай|поправляйся|сочувствую|you got this|you can do it|i'm here for you|i'm with you|proud of you|don't worry|everything will be (?:ok|okay|fine|alright)|hang in there|get well soon|feel better soon|du schaffst das|ich bin für dich da|ich bin stolz auf dich|mach dir keine sorgen|alles wird gut|gute besserung|ce la farai|ce la fai|sono qui per te|sono con te|sono fier[oa] di te|non preoccuparti|andrà tutto bene|guarisci presto|uddalaysan|uddalaysiz|xavotir olma|tashvishlanma|hammasi yaxshi bo'ladi|men yoningdaman|men sen bilanman|faxrlanaman|tuzalib ket|уддалайсан|уддалайсиз|хавотир олма|ташвишланма|ҳаммаси яхши бўлади|ёнингдаман|фахрланаман|тузалиб кет|todo va a estar bien|no te preocupes|ánimo|ne t'inquiète pas|ça va aller|geçmiş olsun|merak etme)`), 'iu');
const PLAN_PROPOSE_RE = new RegExp(apos(NL + String.raw`(давай (встретимся|увидимся|сходим|погуляем|созвонимся|в )|го (гулять|в |на |встретимся|завтра|сегодня)|пойд[её]м (в|на|гулять)|может (встретимся|увидимся|сходим)|когда (встретимся|увидимся)|встретимся|увидимся (в|на|завтра|сегодня|в выходные)|let's meet|wanna (?:meet|hang out|grab)|let's (?:go|hang out|grab|get)|when can we meet|see you (?:tomorrow|tonight|soon|on)|treffen wir uns|lass uns (?:treffen|was machen|rausgehen)|wollen wir (?:uns treffen|was)|sehen wir uns|ci vediamo|vediamoci|usciamo|ci sentiamo|uchrashamiz|uchrashaylik|ko'rishamiz|chiqamizmi|boramizmi|учрашамиз|учрашайлик|кўришамиз|чиқамизми|борамизми|nos vemos|quedamos|on se voit|görüşelim|buluşalım)`), 'iu');
const PLAN_DONE_RE = new RegExp(apos(NL + String.raw`(было (круто|классно|здорово|весело|кайфово|офигенно)|спасибо за (вечер|встречу|прогулку|компанию|день)|классно посидели|хорошо посидели|отлично погуляли|рад(а)? был(а)? (видеть|встрече)|it was (?:great|fun|amazing|nice|lovely|awesome)|thanks for (?:tonight|today|the evening|coming)|had a great time|good to see you|es war (?:schön|toll|super|lustig)|danke für (?:den abend|heute)|schön dich (?:zu sehen|gesehen zu haben)|è stato (?:bello|fantastico|divertente)|grazie per (?:la serata|oggi)|bello vederti|zo'r bo'ldi|yaxshi o'tirdik|ko'rganimdan xursandman|зўр бўлди|яхши ўтирдик|кўрганимдан хурсандман|lo pasamos genial|c'était (?:super|génial)|çok güzeldi)`), 'iu');
const MEMORY_RE = new RegExp(apos(NL + String.raw`(а помнишь|помнишь,? как|помнишь,? когда|помнишь тот|помнишь ту|вспомнил[аи]?,? как|как тогда|remember when|do you remember|remember that time|weißt du noch|erinnerst du dich|ti ricordi|ricordi quando|esingdami|eslaysanmi|esingdan chiqmaydi|эсингдами|эслайсанми|te acuerdas|tu te souviens|hatırlıyor musun)`), 'iu');
const ADVICE_RE = new RegExp(apos(NL + String.raw`(советую|посоветуй|попробуй|рекомендую|лучше (возьми|сделай|напиши|не)|на твоём месте|на твоем месте|как думаешь,? (стоит|лучше)|i recommend|you should|if i were you|what do you think i should|ich empfehle|du solltest|probier mal|an deiner stelle|ti consiglio|dovresti|prova a|al posto tuo|maslahat ber|maslahat beraman|tavsiya qilaman|sinab ko'r|маслаҳат бер|тавсия қиламан|синаб кўр|te recomiendo|deberías|je te conseille|tavsiye ederim)`), 'iu');
const NEWS_RE = new RegExp(apos(NL + String.raw`(прикинь|представляешь|короче,? (сегодня|вчера)|слушай,? (сегодня|вчера)|новость|у меня новости|ты не поверишь|guess what|you won't believe|i have news|big news|did you hear|rate mal|stell dir vor|du wirst es nicht glauben|indovina|non ci crederai|ho una notizia|bilasanmi|bilasizmi|yangilik bor|ishonmaysan|биласанми|биласизми|янгилик бор|ишонмайсан|adivina|tu sais quoi|biliyor musun)`), 'iu');

const CARE_RE = new RegExp(apos(NL + String.raw`(поел[аи]?\?|ты поел|покушал[аи]?|оденься теплее|одевайся теплее|как здоровье|как самочувствие|как себя чувствуешь|позвони (мне|маме|папе)|не болей|береги себя|ты дома\?|дошл[аи]\?|доехал[аи]?\?|напиши,? как (доедешь|дойдешь|дойдёшь)|did you eat|have you eaten|did you get home|are you home\?|text me when you get|take care|how are you feeling|dress warm|hast du (?:schon )?gegessen|bist du (?:gut )?(?:zuhause|angekommen)|pass auf dich auf|schreib mir,? wenn|hai mangiato|sei arrivat[oa]|sei a casa\?|stai attent[oa]|copriti|ovqatlandingmi|ovqat yedingmi|yetib keldingmi|uydamisan|o'zingni ehtiyot qil|ehtiyot bo'l|овқатландингми|етиб келдингми|уйдамисан|эҳтиёт бўл|ўзингни эҳтиёт қил|comiste|llegaste|cuídate|t'as mangé|prends soin de toi|yemek yedin mi|kendine iyi bak)`), 'iu');
const GREET_RE = new RegExp(apos(NL + String.raw`(с днём рождения|с днем рождения|с др(?![\p{L}])|с праздником|с новым годом|с рождеством|с 8 марта|с 23 февраля|с юбилеем|с годовщиной|happy birthday|hbd|merry christmas|happy new year|happy anniversary|happy holidays|alles gute zum geburtstag|frohe weihnachten|frohes neues|guten rutsch|buon compleanno|buon natale|buon anno|felice anno nuovo|tug'ilgan kuning(?:iz)? bilan|yangi yil(?:ingiz)? bilan|bayram(?:ingiz)? bilan|туғилган кунинг(?:из)? билан|янги йил(?:ингиз)? билан|байрам(?:ингиз)? билан|feliz cumpleaños|feliz navidad|joyeux anniversaire|joyeux noël|bonne année|doğum günün kutlu olsun|iyi bayramlar|mutlu yıllar)`), 'iu');
function countBy(msgs, re) { const c = new Counter(); for (const m of msgs) if (re.test(m.text)) c.inc(m.sid); return c; }

// Окно анализа (дни) из R; сообщения без служебных и репостов
function socialReal(parsed, R) { return parsed.msgs.filter(m => !m.service && !m.fwd && m.day >= R.start && m.day <= R.end); }

// ── история отношений (§8) ──
function historyMetrics(msgs, opt = {}) {
  if (!msgs.length) return null;
  const days = new Counter(), months = new Counter(), years = new Counter(), wd = Array(7).fill(0);
  for (const m of msgs) { days.inc(m.day); months.inc(monthKey(m.day)); years.inc(dYear(m.day)); wd[dWeekday(m.day)]++; }
  const ds = [...days.keys()].sort((a, b) => a - b);
  const first = msgs[0], last = msgs[msgs.length - 1];
  const span = ds[ds.length - 1] - ds[0] + 1;
  let streak = [0, null, null], cur = 0, cs = null, gap = [0, null, null], resumptions = [];
  for (let i = 0; i < ds.length; i++) {
    if (i && ds[i] === ds[i - 1] + 1) cur++; else { cur = 1; cs = ds[i]; }
    if (cur > streak[0]) streak = [cur, cs, ds[i]];
    if (i) { const g = ds[i] - ds[i - 1] - 1; if (g > gap[0]) gap = [g, ds[i - 1], ds[i]]; if (g >= 30) resumptions.push({ after: g, day: ds[i] }); }
  }
  const sessions = msgs.reduce((a, m, i) => a + (!i || m.cv !== msgs[i - 1].cv || m.t - msgs[i - 1].t > (opt.gapMinutes || 60) * 60000 ? 1 : 0), 0);
  const perYear = [...years.keys()].sort().map(y => {
    const ym = msgs.filter(m => dYear(m.day) === y);
    const yd = new Set(ym.map(m => m.day));
    const wordsN = sum(ym.map(m => m.toks.length));
    return { year: y, msgs: ym.length, days: yd.size, words: wordsN, avgLen: ym.length ? wordsN / ym.length : 0 };
  });
  return {
    first, last, spanDays: span, activeDays: ds.length, silentDays: span - ds.length, streak, gap, resumptions, sessions,
    topDay: days.most(1)[0], topMonth: months.most(1)[0], topYear: years.most(1)[0], weekday: wd, perYear,
    knownSince: opt.knownSince || null,
  };
}

// ── сравнение мессенджеров (§9) ──
function platformCompare(msgs, people) {
  const by = new Map();
  for (const m of msgs) {
    let p = by.get(m.plat);
    if (!p) by.set(m.plat, p = { plat: m.plat, msgs: 0, words: 0, media: 0, voice: 0, voiceDur: 0, voiceDurKnown: true, react: 0, replies: 0, links: 0, first: m.t, last: m.t, days: new Set(), byPerson: new Counter(), months: new Counter() });
    p.msgs++; p.words += m.toks.length; if (m.media) p.media++; p.links += m.links;
    if (m.media === 'voice_message' || m.media === 'video_message') { p.voice++; if (m.durKnown) p.voiceDur += m.duration; else p.voiceDurKnown = false; }
    if (m.react) p.react += m.react.length; if (m.reply) p.replies++;
    p.first = Math.min(p.first, m.t); p.last = Math.max(p.last, m.t); p.days.add(m.day); p.byPerson.inc(m.sid); p.months.inc(monthKey(m.day));
  }
  const total = msgs.length || 1;
  const list = [...by.values()].map(p => ({
    ...p, share: p.msgs / total * 100, avgLen: p.msgs ? p.words / p.msgs : 0, activeDays: p.days.size,
    reactShown: capOf(p.plat, 'react') ? p.react : NO_DATA, repliesShown: capOf(p.plat, 'reply') === true ? p.replies : NO_DATA,
    voiceDurShown: p.voice ? (p.voiceDurKnown && capOf(p.plat, 'dur') ? fmtDur(p.voiceDur) : NO_DATA) : '—',
    fwdShown: capOf(p.plat, 'fwd') ? 'учтены' : NO_DATA,
  })).sort((a, b) => b.msgs - a.msgs);
  // переходы: какой мессенджер был основным в каждом месяце
  const mk = new Set(); list.forEach(p => p.months.forEach((_, k) => mk.add(k)));
  const timeline = [...mk].sort((a, b) => a - b).map(k => { const row = list.map(p => [p.plat, p.months.g(k)]).sort((a, b) => b[1] - a[1]); return { k, main: row[0][0], row }; });
  const transitions = [];
  for (let i = 1; i < timeline.length; i++) if (timeline[i].main !== timeline[i - 1].main) transitions.push({ k: timeline[i].k, from: timeline[i - 1].main, to: timeline[i].main });
  return { list, timeline, transitions };
}

// ── взаимодействия (§13): только явные ответы, упоминания и реакции ──
// Следующее сообщение НЕ считается ответом предыдущему автору.
function interactions(msgs, people, usernames) {
  const byUid = new Map(msgs.map(m => [m.id, m]));
  const pidByUser = new Map();
  const nameIdx = new Map();
  for (const p of people.list()) [...p.names, p.name].forEach(n => n && nameIdx.set('@' + norm(n).split(' ')[0], p.pid));
  if (usernames) usernames.forEach((key, u) => pidByUser.set('@' + u, key));
  const mx = { reply: new Map(), ment: new Map(), react: new Map() };
  const add = (kind, a, b) => { if (!a || !b || a === b) return; const k = a + '>' + b; mx[kind].set(k, (mx[kind].get(k) || 0) + 1); };
  let has = { reply: false, ment: false, react: false };
  for (const m of msgs) {
    if (m.reply != null) { const t = byUid.get(m.reply); if (t) { add('reply', m.sid, t.sid); has.reply = true; } }
    if (m.ment) for (const x of m.ment) { const k = '@' + norm(x.slice(1)).split(' ')[0]; const pid = x.startsWith('@') ? (nameIdx.get(k) || (pidByUser.has(x) ? people.pidOf(pidByUser.get(x)) : null)) : people.pidOf(x); if (pid) { add('ment', m.sid, pid); has.ment = true; } }
    if (m.react) for (const [who, emo] of m.react) { if (!who) continue; const pid = people.pidOf(who); if (pid) { add('react', pid, m.sid); has.react = true; } }
  }
  const nodes = new Counter(); msgs.forEach(m => nodes.inc(m.sid));
  const edges = new Map();
  for (const kind of ['reply', 'ment', 'react']) for (const [k, n] of mx[kind]) {
    const [a, b] = k.split('>'); const key = a < b ? a + '|' + b : b + '|' + a;
    const e = edges.get(key) || { a: a < b ? a : b, b: a < b ? b : a, reply: 0, ment: 0, react: 0, w: 0 };
    e[kind] += n; e.w += n; edges.set(key, e);
  }
  return { mx, has, nodes, edges: [...edges.values()].sort((x, y) => y.w - x.w) };
}

// ── групповая аналитика без лимита участников (§12) ──
function groupStats(msgs, opt = {}) {
  const P = new Map();
  const get = sid => { let p = P.get(sid); if (!p) P.set(sid, p = { sid, msgs: 0, words: 0, media: 0, voice: 0, stickers: 0, links: 0, night: 0, q: 0, laugh: 0, days: new Set(), first: null, last: null, starts: 0, longest: 0, emoji: 0, nick: new Counter(), repliesGot: 0, repliesGave: 0, reactGot: 0, reactGave: 0, mentGot: 0 }); return p; };
  let prev = null;
  const byUid = new Map(msgs.map(m => [m.id, m]));
  for (const m of msgs) {
    const p = get(m.sid);
    p.msgs++; p.words += m.toks.length; if (m.media) p.media++; if (m.media === 'voice_message') p.voice++; if (m.sticker || m.media === 'sticker') p.stickers++;
    p.links += m.links; p.days.add(m.day); if (p.first == null) p.first = m.t; p.last = m.t;
    const h = new Date(m.t).getUTCHours(); if (h < 5) p.night++;
    if (/\?/.test(m.text)) p.q++;
    if (m.rawToks.some(w => LAUGH_TOKEN_RE.test(w)) || [...m.text].some(c => LAUGH_EMOJI.has(c))) p.laugh++;
    p.emoji += emojis(m.text).length;
    if (m.text.length > p.longest) p.longest = m.text.length;
    if (!prev || prev.cv !== m.cv || m.t - prev.t > (opt.gapMinutes || 60) * 60000) p.starts++;
    for (const x of m.text.matchAll(NICK_RE)) p.nick.inc(norm(x[1] || x[2]));
    if (m.reply != null) { const t = byUid.get(m.reply); if (t && t.sid !== m.sid) { p.repliesGave++; get(t.sid).repliesGot++; } }
    if (m.react) { p.reactGot += m.react.length; }
    prev = m;
  }
  const total = msgs.length || 1, list = [...P.values()].sort((a, b) => b.msgs - a.msgs);
  list.forEach(p => { p.share = p.msgs / total * 100; p.activeDays = p.days.size; p.avgLen = p.msgs ? p.words / p.msgs : 0; delete p.days; });
  return { list, total: msgs.length, people: list.length };
}

// Ничьи: возвращает всех, у кого максимальное значение (и они не нулевые)
function leaders(list, f, minV = 1) {
  let best = -Infinity; for (const x of list) { const v = f(x); if (v > best) best = v; }
  if (!(best >= minV)) return { who: [], v: 0 };
  return { who: list.filter(x => f(x) === best), v: best };
}

// ── дружба (§10) ──
function friendship(msgs, R) {
  const forms = new Map(), nick = new Map(), nickYears = new Map(), support = new Counter(), plans = { propose: new Counter(), done: new Counter(), samples: [] }, memo = [], advice = new Counter(), news = new Counter(), stories = new Counter();
  let voice = new Counter(), voiceDur = new Counter(), voiceUnknown = 0;
  const isIg = makeIgnore((R && R.opt && R.opt.ignore) || []);
  for (const m of msgs) {
    const y = dYear(m.day);
    for (const x of m.text.matchAll(NICK_RE)) {
      const k = norm(x[1] || x[2]), form = norm(x[0]).replace(/[^\p{L}'-]/gu, '');
      if (isIg(form) || isIg(k)) continue;
      if (!forms.has(k)) forms.set(k, new Counter()); forms.get(k).inc(form);
      const w = k;
      if (!nick.has(m.sid)) nick.set(m.sid, new Counter()); nick.get(m.sid).inc(w);
      if (!nickYears.has(w)) nickYears.set(w, new Counter()); nickYears.get(w).inc(y);
    }
    if (SUPPORT_RE.test(m.text)) support.inc(m.sid);
    if (PLAN_PROPOSE_RE.test(m.text)) { plans.propose.inc(m.sid); if (plans.samples.length < 30) plans.samples.push(m); }
    if (PLAN_DONE_RE.test(m.text)) plans.done.inc(m.sid);
    if (MEMORY_RE.test(m.text)) memo.push(m);
    if (ADVICE_RE.test(m.text)) advice.inc(m.sid);
    if (NEWS_RE.test(m.text)) news.inc(m.sid);
    if (m.text.length >= 400) stories.inc(m.sid);
    if (m.media === 'voice_message') { voice.inc(m.sid); if (m.durKnown) voiceDur.inc(m.sid, m.duration); else voiceUnknown++; }
  }
  // показываем самую частую форму слова: «легенда», а не основу «легенд»
  const shown = k => (forms.get(k) ? forms.get(k).most(1)[0][0] : k);
  const ren = c => { const o = new Counter(); c.forEach((v, k) => o.inc(shown(k), v)); return o; };
  for (const [s, c] of nick) nick.set(s, ren(c));
  for (const [k, c] of [...nickYears]) { nickYears.delete(k); const sk = shown(k); if (nickYears.has(sk)) c.forEach((v, y) => nickYears.get(sk).inc(y, v)); else nickYears.set(sk, c); }
  const years = [...new Set(msgs.map(m => dYear(m.day)))].sort();
  const yearNick = years.map(y => ({ y, top: [...nickYears].map(([w, c]) => [w, c.g(y)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5) }));
  const appeared = [], vanished = [];
  if (years.length > 1) {
    const ly = years[years.length - 1], py = years[years.length - 2];
    for (const [w, c] of nickYears) { if (c.g(ly) >= 2 && !c.g(py)) appeared.push([w, c.g(ly)]); if (c.g(py) >= 2 && !c.g(ly)) vanished.push([w, c.g(py)]); }
  }
  return { nick, yearNick, appeared, vanished, support, plans, memo, advice, news, stories, voice, voiceDur, voiceUnknown, years };
}

// «В этот день»: сообщения в ту же дату прошлых лет
function onThisDay(msgs, refDay) {
  const d = dD(refDay), out = [];
  for (const m of msgs) { const x = dD(m.day); if (x.getUTCMonth() === d.getUTCMonth() && x.getUTCDate() === d.getUTCDate() && x.getUTCFullYear() < d.getUTCFullYear() && m.text.length > 20) out.push(m); }
  return out.slice(-12);
}

// ── социальная вселенная (§14) ──
function universe(S, parsed, R, mePid) {
  const msgs = socialReal(parsed, R);
  const per = new Map();
  const convBy = new Map(parsed.convs.map(c => [c.key, c]));
  for (const m of msgs) {
    const c = convBy.get(m.cv);
    const others = c ? convOthers(S, c) : [];
    const targets = m.sid === mePid ? others.filter(pid => !S.people.isOff(pid)) : [m.sid];
    for (const pid of targets) {
      if (!pid || pid === mePid) continue;
      let p = per.get(pid);
      if (!p) per.set(pid, p = { pid, mine: 0, theirs: 0, groupMsgs: 0, convs: new Set(), plats: new Set(), days: new Set(), first: m.t, last: m.t, years: new Counter() });
      if (c && c.type === 'group') { if (m.sid === pid) p.groupMsgs++; } else if (m.sid === mePid) p.mine++; else p.theirs++;
      p.convs.add(m.cv); p.plats.add(m.plat); p.days.add(m.day); p.last = m.t; p.years.inc(dYear(m.day));
    }
  }
  const list = [...per.values()].map(p => ({ ...p, total: p.mine + p.theirs, convN: p.convs.size, platN: p.plats.size, activeDays: p.days.size, myShare: p.mine + p.theirs ? p.mine / (p.mine + p.theirs) * 100 : null }))
    .filter(p => p.total + p.groupMsgs > 0).sort((a, b) => (b.total + b.groupMsgs) - (a.total + a.groupMsgs));
  const years = [...new Set(msgs.map(m => dYear(m.day)))].sort();
  const circle = years.map(y => ({ y, people: list.filter(p => p.years.g(y) >= 5).length, newPeople: list.filter(p => dYear(Math.floor(p.first / DAY)) === y).length, top: (list.slice().sort((a, b) => b.years.g(y) - a.years.g(y))[0] || {}).pid }));
  const plats = new Counter(); msgs.forEach(m => plats.inc(m.plat));
  const convTypes = { personal: 0, group: 0 };
  parsed.convs.forEach(c => { convTypes[c.type === 'group' ? 'group' : 'personal']++; });
  const myMsgs = msgs.filter(m => m.sid === mePid).length;
  return { list, years, circle, plats, convTypes, myMsgs, total: msgs.length, people: list.length, convN: parsed.convs.length };
}

// Сводка всего социального анализа для модели
function buildSocial(S, parsed, R, cfg = {}) {
  const msgs = socialReal(parsed, R);
  const me = S.people.me();
  const people = S.people;
  const usernames = new Map(); parsed.convs.forEach(c => c.usernames && c.usernames.forEach((v, k) => usernames.set(k, v)));
  return {
    scope: cfg.scope || 'single', rel: cfg.rel || 'universal', me: me ? me.pid : null,
    plats: parsed.plats, multiPlat: parsed.plats.length > 1,
    hist: historyMetrics(msgs, { gapMinutes: R.opt.gapMinutes, knownSince: cfg.knownSince }),
    platforms: platformCompare(msgs),
    inter: interactions(msgs, people, usernames),
    group: groupStats(msgs, { gapMinutes: R.opt.gapMinutes }),
    friend: friendship(msgs, R),
    otd: onThisDay(msgs, msgs.length ? msgs[msgs.length - 1].day : 0),
    uni: cfg.scope === 'universe' && me ? universe(S, parsed, R, me.pid) : null,
    family: [...people.persons.values()].filter(p => p.cat === 'family' && parsed.names[p.pid]),
    care: countBy(msgs, CARE_RE), greet: countBy(msgs, GREET_RE),
    events: cfg.events || [],
  };
}
