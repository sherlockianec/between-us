// ═══════════════════════════ Экспорт v2.1 и безопасная публикация ═══════════════════════════
// Безопасный режим скрывает имена (→ «Участник N»), прозвища, цитаты, телефоны, идентификаторы, названия чатов
// и чувствительные темы — во всех форматах, включая JSON и CSV.

const SENSITIVE_TOPICS = new Set(['Здоровье', 'Финансы', 'Отношения', 'Семья']);
const SAFE_HIDE_FRAMES = new Set(['fr-nick', 'fr-nick-who', 'fr-nick-new', 'fr-nick-gone', 'fam-roles', 'hist-first', 'fr-otd', 'fr-memory', 'cute-word', 'cute-who', 'tender-words', 'yoy-words', 'lang-love-forms']);

// Обезличенная модель для публикации: те же расчёты, другие подписи
function safeModel(M) {
  const S = buildModel(M.R, Object.assign({}, M.cfg, { anon: 'generic', quotes: false, title: 'наша переписка' }));
  extendModel(S, { rel: M.rel, scope: M.scope, social: M.soc, noms: M.noms, allNames: {} });
  S.safe = true;
  S.topics = Object.assign({}, S.topics, { rows: S.topics.rows.filter(r => !SENSITIVE_TOPICS.has(r.k)) });
  return S;
}
function safeDeck(deck) { return Object.assign({}, deck, { items: deck.items.filter(it => !SAFE_HIDE_FRAMES.has(it.id)) }); }

// Рекурсивная зачистка JSON: убираем тексты и всё, что похоже на личные данные
const SAFE_DROP_KEYS = /^(topWords|phrases|words|quotes?|samples?|examples?|text|title|chatName|nick|nicknames|memo|names?)$/i;
function scrubJSON(o) {
  if (Array.isArray(o)) return o.map(scrubJSON);
  if (o && typeof o === 'object') { const r = {}; for (const [k, v] of Object.entries(o)) if (!SAFE_DROP_KEYS.test(k)) r[k] = scrubJSON(v); return r; }
  if (typeof o === 'string' && SENSITIVE_RE.test(o)) return '[скрыто]';
  return o;
}

function socialJSON(M) {
  const s = M.soc; if (!s) return null;
  const nm = x => (M.allNames && M.allNames[x]) || M.names[x] || x;
  return {
    scope: M.scope, relationship: M.rel, platforms: s.plats,
    history: s.hist && { firstDay: isoDay(s.hist.first.day), lastDay: isoDay(s.hist.last.day), spanDays: s.hist.spanDays, activeDays: s.hist.activeDays, silentDays: s.hist.silentDays, longestStreak: s.hist.streak[0], longestGapDays: s.hist.gap[0], resumptions: s.hist.resumptions.length, conversations: s.hist.sessions, perYear: s.hist.perYear },
    platformComparison: s.platforms.list.map(p => ({ platform: PLATFORMS[p.plat].name, messages: p.msgs, share: Math.round(p.share * 10) / 10, avgWords: Math.round(p.avgLen * 10) / 10, media: p.media, voice: p.voice, voiceDuration: p.voiceDurShown, reactions: p.reactShown, replies: p.repliesShown, from: new Date(p.first).toISOString().slice(0, 10), to: new Date(p.last).toISOString().slice(0, 10) })),
    transitions: s.platforms.transitions.map(t => ({ month: mkLabel(t.k), from: PLATFORMS[t.from].name, to: PLATFORMS[t.to].name })),
    participants: s.group.list.map(p => ({ name: nm(p.sid), messages: p.msgs, words: p.words, share: Math.round(p.share * 10) / 10, activeDays: p.activeDays, conversationsStarted: p.starts, media: p.media, voice: p.voice, night: p.night, questions: p.q, laughs: p.laugh, repliesGiven: p.repliesGave, repliesReceived: p.repliesGot, reactionsReceived: p.reactGot })),
    interactions: { measured: s.inter.has, edges: s.inter.edges.map(e => ({ a: nm(e.a), b: nm(e.b), replies: e.reply, mentions: e.ment, reactions: e.react })) },
    nominations: M.noms.map(n => ({ title: n.title, formula: n.formula, winners: n.who.map(nm), value: n.value, tie: n.tie })),
    universe: s.uni && { people: s.uni.people, conversations: s.uni.convN, messages: s.uni.total, circleByYear: s.uni.circle.map(c => ({ year: c.y, people: c.people, newPeople: c.newPeople })), contacts: s.uni.list.map(p => ({ name: nm(p.pid), mine: p.mine, theirs: p.theirs, groupMessages: p.groupMsgs, conversations: p.convN, platforms: [...p.plats].map(x => PLATFORMS[x].name), activeDays: p.activeDays })) },
    note: 'Только агрегаты. Текст переписки не включён.',
  };
}

function exportSocial(kind, M, safe) {
  const SM = safe ? safeModel(M) : M;
  const data = socialJSON(SM);
  if (!data) throw new Error('Социальная аналитика доступна после загрузки через новый экран импорта.');
  const nm = x => (SM.allNames && SM.allNames[x]) || SM.names[x] || x;
  const csv = rows => download(new Blob([csvOf(rows)], { type: 'text/csv' }), exportName('csv', '-' + kind + (safe ? '-safe' : '')));
  if (kind === 'social') {
    const out = { generator: 'Between Us', version: APP_VERSION, created: new Date().toISOString(), stats: modelJSON(SM), social: data };
    return download(new Blob([JSON.stringify(safe ? scrubJSON(out) : out, null, 2)], { type: 'application/json' }), exportName('json', '-social' + (safe ? '-safe' : '')));
  }
  if (kind === 'people') return csv([['участник', 'сообщений', 'слов', 'доля %', 'активных дней', 'начал разговоров', 'медиа', 'голосовых', 'ночью', 'вопросов', 'смех', 'ответил', 'ответили ему', 'реакций получил'],
    ...data.participants.map(p => [p.name, p.messages, p.words, p.share, p.activeDays, p.conversationsStarted, p.media, p.voice, p.night, p.questions, p.laughs, p.repliesGiven, p.repliesReceived, p.reactionsReceived])]);
  if (kind === 'platforms') return csv([['мессенджер', 'сообщений', 'доля %', 'слов в сообщении', 'медиа', 'голосовых', 'длительность голосовых', 'реакции', 'ответы', 'с', 'по'],
    ...data.platformComparison.map(p => [p.platform, p.messages, p.share, p.avgWords, p.media, p.voice, p.voiceDuration, p.reactions, p.replies, p.from, p.to])]);
  if (kind === 'matrix') {
    const ids = SM.soc.group.list.slice(0, 40).map(p => p.sid), mx = SM.soc.inter.mx;
    const cell = (a, b) => ['reply', 'ment', 'react'].map(k => mx[k].get(a + '>' + b) || 0);
    return csv([['кто → кому', ...ids.map(nm)], ...ids.map(a => [nm(a), ...ids.map(b => (a === b ? '' : cell(a, b).join('/')))]), [], ['в ячейке: ответы / упоминания / реакции']]);
  }
  if (kind === 'noms') return csv([['номинация', 'победитель', 'значение', 'формула'], ...data.nominations.map(n => [n.title, n.winners.join(' и '), n.value, n.formula])]);
  if (kind === 'galaxy') {
    const c = fctx(SM);
    const svg = galaxySvg(c, 24).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="background:#130B33;font-family:sans-serif" ').replace(/var\(--fg\)/g, '#EDE9FF').replace(/var\(--bg\)/g, '#130B33')
      .replace(/fill:color-mix\([^)]*\)\)?/g, 'fill:#A49BD1').replace(/var\(--p[ab]\)/g, '#7CF0D3');
    return download(new Blob([svg.replace('<g class="ge">', '<g class="ge" stroke="#EDE9FF">').replace(/<text /g, '<text fill="#EDE9FF" font-size="15" text-anchor="middle" ')], { type: 'image/svg+xml' }), exportName('svg', '-galaxy' + (safe ? '-safe' : '')));
  }
}
