// ═══════════════════════════ Кадры: языки переписки ═══════════════════════════
// Глава «Языки» — только если в переписке хотя бы два заметных языка (≥3% и ≥20 сообщений, см. languageSummary).
// В русской переписке её нет, поэтому русский отчёт остаётся прежним.

CHAPTERS.splice(CHAPTERS.findIndex(c => c[0] === 'words') + 1, 0, ['lang', 'Языки', 'На каком языке мы говорим']);
CHAPTERS.forEach((c, i) => { CH_IDX[c[0]] = i; });

const LG_ = M => (M.lang && M.lang.multi ? M.lang : null);
const pctS = v => `${Math.round(v * 100)}%`;
const langDot = l => `<i class="pd" style="--c:${langCol(l)}"></i>`;
const langChip = (l, extra = '') => `${langDot(l)}${esc(langName(l))}${extra}`;
// Полоса долей языков: цвет — язык, подпись — процент (если кусок не слишком узкий)
function langBar(rows, total) {
  const t = total || sum(rows.map(r => r.n)) || 1;
  return `<div class="sp" data-a="grow">${rows.filter(r => r.n > 0).map((r, i) => `<span style="--c:${langCol(r.l)};flex:${r.n};--i:${i}"><b>${r.n / t >= 0.08 ? pctS(r.n / t) : ''}</b></span>`).join('')}</div>`;
}

F('lang-share', 'lang', 'На каких языках мы говорим', {
  when: M => LG_(M), prefer: ['swiss', 'paper', 'cosmos'], anim: 'slide',
  body: c => {
    const G = LG_(c.M), n = G.sig.length;
    return {
      main: `${kick('языки переписки')}${hl(`${n} ${plural(n, ['язык', 'языка', 'языков'])} — и все считаются`)}`,
      viz: hbars(G.rows.slice(0, 7).map(r => [esc(langName(r.l)), r.n, langCol(r.l), `${fmt(r.n)} · ${pctS(r.share)}`])),
      foot: `${fmt(G.und)} ${plural(G.und, ['сообщение', 'сообщения', 'сообщений'])} без явного языка («ок», смех, эмодзи) в доли не входят. Признания, ласковые слова, смех и ритуалы считаются на всех языках.`,
    };
  },
});
F('lang-who', 'lang', 'Кто на каком языке пишет', {
  when: M => LG_(M) && M.main.length >= 2, prefer: ['ink', 'midnight', 'ultramarine'], anim: 'grow',
  body: c => {
    const G = LG_(c.M), ppl = c.main.filter(s => G.per[s].known > 0).slice(0, 6);
    const rowsOf = s => G.per[s].rows.slice(0, 5);
    const diff = ppl.length >= 2 && new Set(ppl.map(s => G.per[s].main)).size > 1;
    const head = diff ? ppl.slice(0, 2).map(s => `${c.pm(s)}${c.nm(s)} — ${esc(LANG_IN[G.per[s].main] || langName(G.per[s].main))}`).join(', ') : `Оба чаще пишут ${esc(LANG_IN[G.per[ppl[0]].main] || '')}`;
    const used = new Set(); ppl.forEach(s => rowsOf(s).forEach(r => used.add(r.l)));
    return {
      main: `${kick('у каждого свой язык')}${hl(head, 'small')}`,
      viz: `${ppl.map(s => `<div class="lgp">${c.pm(s)}<span class="ln">${c.nm(s)}</span>${langBar(rowsOf(s), G.per[s].known)}</div>`).join('')}${chips([...used].map(l => langChip(l)))}`,
    };
  },
});
F('lang-mix', 'lang', 'Два языка в одном сообщении', {
  when: M => LG_(M) && LG_(M).mixed >= 10, prefer: ['acid', 'electric', 'poppink'], anim: 'count',
  body: c => {
    const G = LG_(c.M);
    return {
      main: `${kick('смешанные сообщения')}${bigN(G.mixed, `${plural(G.mixed, ['сообщение', 'сообщения', 'сообщений'])} сразу на двух языках — ${pctS(G.mixRate)}`)}`,
      viz: `${chips(G.pairs.map(([p, n]) => p.split('+').map(l => `${langDot(l)}${LANG_SHORT[l] || l}`).join(' + ') + ` · ${fmt(n)}`))}${legend(c, s => fmt(G.per[s].mixed), c.main)}`,
      foot: '«jonim, i love you», «хорошо, rahmat» — у второго языка должно быть хотя бы одно уверенное слово.',
    };
  },
});
F('lang-switch', 'lang', 'Кто переключает язык', {
  when: M => LG_(M) && LG_(M).switches >= 10 && M.main.length >= 2, prefer: ['retro', 'tangerine'], anim: 'grow',
  body: c => {
    const G = LG_(c.M), v = c.by(s => G.per[s].switches);
    return { main: `${kick('смена языка от сообщения к сообщению')}${hl(leaderLine(c, v, 'Чаще переключается'))}`, viz: `${splitBar(c, v)}${legend(c, s => `${fmt(v[s])} ${plural(v[s], TIMES)}`)}`,
      foot: 'Переключение — следующее сообщение того же человека на другом языке. Сообщения без явного языка пропускаются.' };
  },
});
F('lang-echo', 'lang', 'Отвечаешь на языке собеседника', {
  when: M => LG_(M) && M.main.length >= 2 && M.main.filter(s => LG_(M).per[s].echo != null).length >= 2, prefer: ['lavender', 'matcha'], anim: 'slide',
  body: c => {
    const G = LG_(c.M), ppl = c.main.filter(s => G.per[s].echo != null);
    const top = ppl.slice().sort((a, b) => G.per[b].echo - G.per[a].echo)[0];
    return {
      main: `${kick('эхо')}${hl(`${c.pm(top)}${c.nm(top)} чаще подхватывает язык собеседника — ${pctS(G.per[top].echo)}`, 'small')}`,
      viz: hbars(ppl.map(s => [c.nm(s), G.per[s].echo * 100, c.col(s), `${pctS(G.per[s].echo)} из ${fmt(G.per[s].echoN)}`])),
      foot: 'Ответ — сообщение в течение 6 часов после сообщения другого человека. Эхо — ответ на том же языке.',
    };
  },
});
F('lang-love', 'lang', 'Язык любви', {
  when: M => M.lang && M.lang.love.length >= 2 && sum(M.lang.love.map(r => r.n)) >= 5, prefer: ['romance', 'poppink', 'sunny'], anim: 'slide',
  body: c => {
    const G = c.M.lang, top = G.love[0], all = sum(G.love.map(r => r.n));
    return {
      main: `${kick('на каком языке «люблю»')}${hl(`Чаще всего — ${esc(LOVE_LANG_NAMES[top.l] ? 'по-' + LOVE_LANG_NAMES[top.l].replace(/ий$/, 'и') : LANG_IN[top.l] || langName(top.l))}`)}`,
      viz: hbars(G.love.slice(0, 7).map(r => [esc(loveLangName(r.l)), r.n, langCol(r.l === 'uz' ? 'uz-latn' : r.l), `${fmt(r.n)} · ${pctS(r.n / all)}`])),
      foot: 'Каждое признание — на своём языке: «seni sevaman», «ti amo» и «люблю тебя» в одном сообщении — три признания трёх языков.',
    };
  },
});
F('lang-love-forms', 'lang', 'Как мы говорим «люблю»', {
  when: M => M.quotes && M.lang && M.lang.love.length >= 2 && M.lang.loveForms.length >= 3, prefer: ['romance', 'paper', 'butter'], anim: 'slide',
  body: c => {
    const f = c.M.lang.loveForms.filter(x => !SENSITIVE_RE.test(x.f) && x.f.length <= 40);
    return { main: `${kick('все наши «люблю»')}${hl(`«${esc(f[0].f)}» — ${fmt(f[0].n)} ${plural(f[0].n, TIMES)}`, 'small')}`,
      viz: wordStack(f.map(x => [`${x.f} · ${LANG_SHORT[x.l === 'uz' ? 'uz-latn' : x.l] || x.l}`, x.n]), 7),
      foot: 'Написание сохранено, как было: с ошибками, без апострофа, латиницей или кириллицей.' };
  },
});
F('lang-months', 'lang', 'Языки по месяцам', {
  when: M => LG_(M) && LG_(M).byMonth.filter(x => x.main).length >= 3, prefer: ['retro', 'ocean', 'archive'], anim: 'slide',
  body: c => {
    const G = LG_(c.M), ms = G.byMonth.filter(x => x.main).slice(-36), tr = G.transitions, last = tr[tr.length - 1];
    return {
      main: `${kick('основной язык месяца')}${hl(last ? `${esc(langName(last.from))} → ${esc(langName(last.to))}` : `Всё время — ${esc(langName(ms[0].main))}`, 'small')}`,
      viz: `<div class="pt2" data-a="grow">${ms.map((x, i) => `<i style="--c:${langCol(x.main)};--i:${i}"></i>`).join('')}</div>${chips([...new Set(ms.map(x => x.main))].map(l => langChip(l)))}`,
      foot: last ? `Смен основного языка: ${tr.length}. Последняя — ${mkLabel(last.k)}.` : `${mkLabel(ms[0].k)} — ${mkLabel(ms[ms.length - 1].k)}`,
    };
  },
});
F('lang-hours', 'lang', 'Языки по часам', {
  when: M => LG_(M) && LG_(M).hours.filter(x => x.n >= 50).length >= 2 && new Set(LG_(M).hours.filter(x => x.n >= 50).map(x => x.peak)).size >= 2, prefer: ['midnight', 'cosmos'], anim: 'pop',
  body: c => {
    const H = LG_(c.M).hours.filter(x => x.n >= 50).slice(0, 5);
    return { main: `${kick('у каждого языка своё время')}${hl(H.slice(0, 2).map(x => `${esc(LANG_IN[x.l] || langName(x.l))} — в ${pad(x.peak)}:00`).join(', '), 'small')}`,
      viz: `<div class="sc" data-a="slide">${H.map((x, i) => `<div style="--i:${i}"><b>${pad(x.peak)}:00</b><span>${langDot(x.l)}${esc(langName(x.l))}</span><em>${fmt(x.n)} сообщ.</em></div>`).join('')}</div>`,
      foot: 'Час, когда на этом языке пишут больше всего.' };
  },
});
F('lang-uz-script', 'lang', 'Узбекский: латиница или кириллица', {
  when: M => M.lang && M.lang.uz.latn >= 20 && M.lang.uz.cyrl >= 20, prefer: ['swiss', 'matcha'], anim: 'grow',
  body: c => {
    const G = c.M.lang, ppl = c.main.filter(s => G.per[s].rows.some(r => r.l.startsWith('uz-')));
    const rows = s => G.per[s].rows.filter(r => r.l.startsWith('uz-'));
    const lat = G.uz.latn >= G.uz.cyrl;
    return { main: `${kick('один язык — две письменности')}${hl(`Чаще — ${lat ? 'латиницей' : 'кириллицей'}: ${pctS((lat ? G.uz.latn : G.uz.cyrl) / (G.uz.latn + G.uz.cyrl))}`)}`,
      viz: `${ppl.map(s => `<div class="lgp">${c.pm(s)}<span class="ln">${c.nm(s)}</span>${langBar(rows(s))}</div>`).join('')}${chips(['uz-latn', 'uz-cyrl'].map(l => langChip(l)))}` };
  },
});
F('lang-apos', 'lang', 'Как вы пишете oʻ', {
  when: M => M.lang && sum(M.lang.apos.map(x => x[1])) >= 20 && M.lang.apos.length >= 2, prefer: ['paper', 'archive', 'butter'], anim: 'slide',
  body: c => {
    const A = c.M.lang.apos, top = A[0], ppl = c.main.filter(s => c.M.lang.per[s].apos.total() >= 10);
    const fav = s => { const t = c.M.lang.per[s].apos.most(1)[0]; return t ? APOS_NAMES[t[0]].split(' — ')[0] : '—'; };
    return { main: `${kick('узбекские oʻ и gʻ')}${hl(esc(APOS_NAMES[top[0]]), 'small')}`,
      viz: `${hbars(A.slice(0, 6).map(([k, n]) => [esc(APOS_NAMES[k]), n, null, fmt(n)]))}${ppl.length >= 2 ? legend(c, s => esc(fav(s)), ppl) : ''}`,
      foot: 'Правильный знак — ʻ (U+02BB). Чаще всего его заменяют обычным апострофом или пропускают совсем: «yoq», «boladi».' };
  },
});

FRAMES.forEach(f => { FRAME_BY_ID[f.id] = f; });
