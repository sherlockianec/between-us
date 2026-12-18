// ═══════════════════════════ Views (вкладки) ═══════════════════════════
// Весь пользовательский текст выводится через esc(). Цитаты — только если включены и не скрыты.

const pdot = (M, s) => `<span class="sw" style="--c:var(--c${Math.min(M.pidx[s] || 0, 5)})"></span>`;
const pname = (M, s) => `${pdot(M, s)}${esc(M.names[s])}`;
const block = (title, inner, noteText, cls = '') => `<section class="panel blk ${cls}"><h3>${title}</h3>${inner}${noteText ? `<p class="note">${noteText}</p>` : ''}</section>`;
function rowsTable(head, rows) { return `<div class="tbl"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="l"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
function barList(rows, colorOf) { // rows: [label, value, display?, sid?]
  const mx = Math.max(1, ...rows.map(r => r[1]));
  return `<ol class="wl">${rows.map(([l, v, d, s]) => `<li><span class="w">${l}</span><span class="c">${d != null ? d : fmt(v)}</span><span class="mb"><i style="--c:${colorOf ? colorOf(s) : 'var(--ink2)'};width:${(v / mx * 100).toFixed(1)}%"></i></span></li>`).join('')}</ol>`;
}
const pcol = (M, s) => `var(--c${Math.min(M.pidx[s] || 0, 5)})`;
function msgCard(M, m, hideBtn = true) {
  return `<div class="mc"><div class="mq" style="--c:${pcol(M, m.sid)}">${esc(snippet(m.text, 400))}</div><div class="mm">${pname(M, m.sid)} · ${fdate(m.day, true)}, ${hm(m.t)}${hideBtn ? ` <button class="lnk" data-hide="${m.id}">скрыть</button>` : ''}</div></div>`;
}

const VIEWS = {
  overview(v) {
    const M = state.M, R = M.R, slides = deckSlides(M, state.deck);
    const love = sum(M.people.map(s => R.pp[s].love_msgs)), laugh = sum(M.people.map(s => R.pp[s].laugh_msgs));
    const tiles = [[fmt(R.total), plural(R.total, MSGS)], [fmt(R.daysTotal - R.silent.length), `${plural(R.daysTotal - R.silent.length, DAYS)} на связи из ${fmt(R.daysTotal)}`],
      [fmt(M.scale.words), plural(M.scale.words, WORDS_F)], [fmt(love), 'признаний в любви'], [fmt(laugh), `${plural(laugh, TIMES)} смеялись`], [fmt(R.totalFwd), 'репостов (не в счёт)']];
    v.innerHTML = `${state.demo ? '<div class="demo-banner">Демо-режим: все сообщения и имена вымышлены. Загрузите свой result.json, чтобы увидеть свои итоги.</div>' : ''}
<section class="panel ov">
  <div class="ov-l"><p class="kicker">ваши итоги готовы</p><h2 class="ovh">${slides.length} ${plural(slides.length, ['кадр', 'кадра', 'кадров'])} в истории</h2>
  <div class="actions"><button class="btn" id="ovPlay">▶ Смотреть историю</button></div>
  <div class="ovt">${tiles.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
  ${R.group ? '<p class="note">Групповой чат: показаны 6 самых активных участников, остальные объединены в «Остальные». Общие числа включают всех.</p>' : ''}
  </div>
  <div class="ov-r" id="ovThumbs"></div>
</section>
<section class="panel" id="ovExport"></section>
<p class="note privacy">Всё посчитано в этом браузере. Файл никуда не отправлялся. Показатели вроде грамотности, тем и эмоций — эвристики по словарям, а не оценка людей или отношений.</p>`;
    const th = v.querySelector('#ovThumbs');
    th.innerHTML = slides.slice(0, 6).map((s, i) => `<button class="thumb" data-i="${i}" aria-label="${esc(s.title)}"><span class="th-h"></span></button>`).join('');
    th.querySelectorAll('.thumb').forEach((b, i) => mountFrame(b.querySelector('.th-h'), slides[i].html, 150, 270));
    th.addEventListener('click', e => { const b = e.target.closest('.thumb'); if (b) openPresentation(+b.dataset.i); });
    v.querySelector('#ovPlay').onclick = () => openPresentation(0, false);
    v.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => showTab(b.dataset.go); });
    exportPanel(v.querySelector('#ovExport'));
  },

  analytics(v) {
    const M = state.M, S = Object.assign({}, M.R, { names: M.names });
    v.innerHTML = renderDashboard(S, Object.assign({}, state.opt, { title: M.title, final: M.final, lemma: M.lemma }));
    v.insertAdjacentHTML('afterbegin', `<div class="actions" style="margin:0 0 14px"><button class="btn ghost" id="anHtml">Сохранить дашборд (.html)</button><button class="btn ghost" id="anCsv">Таблица по дням (.csv)</button></div>`);
    v.querySelector('#anHtml').onclick = exportDashboardHTML;
    v.querySelector('#anCsv').onclick = () => download(new Blob([daysCSV(S)], { type: 'text/csv' }), exportName('csv', '-days'));
  },

  calendar(v) {
    const M = state.M, R = M.R;
    const mode = v.dataset.mode || 'activity';
    const maxN = maxOf([...R.byDay.values()].map(D => D.cnt.total()), 1);
    const cell = d => {
      const D = R.byDay.get(d); if (!D) return '<i class="cd x"></i>';
      const n = D.cnt.total();
      let st = '', cls = '';
      if (mode === 'activity') st = n ? `--c:var(--c0);--p:${Math.round(15 + 85 * n / maxN)}%` : '';
      else if (mode === 'first') st = D.first ? `--c:${pcol(M, D.first)};--p:85%` : '';
      else if (mode === 'winner') st = D.winner && D.winner !== 'tie' ? `--c:${pcol(M, D.winner)};--p:85%` : D.winner === 'tie' ? '--c:var(--tie);--p:90%' : '';
      else if (mode === 'love') st = R.loveDays.g(d) ? `--c:var(--c1);--p:${Math.min(100, 30 + R.loveDays.g(d) * 15)}%` : '';
      if (!n) cls = ' e';
      const tip = `${fdate(d, true)}, ${WEEKDAYS_FULL[dWeekday(d)]}\n${n ? M.people.map(s => `${M.names[s]}: ${D.cnt.g(s)}`).join('\n') + (D.first ? `\nпервым: ${M.names[D.first]} в ${hm(D.firstT)}` : '') + (R.loveDays.g(d) ? `\n❤ признаний: ${R.loveDays.g(d)}` : '') : 'тишина'}`;
      return `<i class="cd${cls}" style="${st}" data-tip="${esc(tip)}">${dDate(d)}</i>`;
    };
    let html = '';
    for (let mk = monthKey(R.start); mk <= monthKey(R.end); mk++) {
      const y = Math.floor(mk / 12), m = mk % 12, d0 = dayOf(y, m, 1), n = dayOf(y, m + 1, 1) - d0;
      let cells = '<i class="cd b"></i>'.repeat(dWeekday(d0));
      for (let d = d0; d < d0 + n; d++) cells += d < R.start || d > R.end ? `<i class="cd x">${dDate(d)}</i>` : cell(d);
      const M2 = R.months.get(mk);
      html += `<div class="cm"><p class="cmh">${MONTHS[m]} ${y} <span>${M2 ? fmt(M2.cnt.total()) : 0}</span></p><div class="cg">${WEEKDAYS.map(w => `<b>${w}</b>`).join('')}${cells}</div></div>`;
    }
    v.innerHTML = block('Календарь', `<div class="seg" role="radiogroup">${[['activity', 'Активность'], ['first', 'Кто первым'], ['winner', 'Кто больше'], ['love', 'Признания']].map(([k, n]) => `<button data-mode="${k}" aria-pressed="${k === mode}">${n}</button>`).join('')}</div>
<p class="legend-inline">${M.people.map(s => pname(M, s)).join(' &nbsp; ')}</p><div class="cal">${html}</div>`,
      `Наведите на день, чтобы увидеть подробности. День начинается в ${pad(R.opt.dayStart)}:00. Дни после последнего сообщения экспорта не считаются тишиной${R.range.exportEndKnown ? ' (граница экспорта задана вручную)' : ''}.`);
    v.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => { v.dataset.mode = b.dataset.mode; VIEWS.calendar(v); }; });
  },

  lingo(v) {
    const M = state.M, R = M.R;
    const lemmaSw = `<div class="seg"><button data-lem="0" aria-pressed="${!M.lemma}">Словоформы</button><button data-lem="1" aria-pressed="${M.lemma}">Нормализованные слова</button></div>`;
    const words = `<div class="cols">${M.people.map(s => `<div><p class="ph">${pname(M, s)}</p>${barList(M.words.by[s].most(12).map(([w, c]) => [esc(w), c, null, s]), x => pcol(M, x))}</div>`).join('')}</div>`;
    const lo = M.two ? `<div class="cols">${M.main.map(s => `<div><p class="ph">${pname(M, s)}</p>${rowsTable(['слово', 'раз', 'z'], characteristic(R, s, M.lemma, 12).map(([w, z, c]) => [esc(w), fmt(c), f1(z)]))}</div>`).join('')}</div>` : '<p class="note">Нужно хотя бы два участника.</p>';
    const ph = rowsTable(['фраза', 'всего', ...M.people.map(s => esc(M.names[s]))], R.phrases.slice(0, 20).map(([p, c]) => [`«${esc(p)}»`, fmt(c), ...M.people.map(s => fmt((R.phraseBy[p] || new Counter()).g(s)))]));
    const fil = `<div class="cols">${M.people.map(s => `<div><p class="ph">${pname(M, s)} · ${f1(R.pp[s].fillers / Math.max(R.pp[s].words, 1) * 1000)} на 1000 слов</p>${barList(R.fillerBy[s].most(8).map(([w, c]) => [esc(w), c, null, s]), x => pcol(M, x))}</div>`).join('')}</div>`;
    const G = R.grammar;
    const gr = rowsTable(['', ...M.people.map(s => pname(M, s))], [
      ['<b>индекс аккуратности</b>', ...M.people.map(s => `<b>${G[s].score}</b>${G[s].lowData ? ' <small>(мало текста)</small>' : ''}`)],
      ['ошибок на 1000 слов', ...M.people.map(s => f1(G[s].err_per1000))],
      ...gramCats(G, M.people).map(c => [`— ${c}`, ...M.people.map(s => f1(G[s].cat_per1000[c] || 0))]),
      ...gramLangs(G, M.people).map(l => [`ошибок на 1000 слов ${LANG_IN[l]}`, ...M.people.map(s => { const v = gramLangVal(G, s, l); return v == null ? '—' : f1(v); })]),
      ['запятые перед союзами', ...M.people.map(s => (G[s].comma == null ? '—' : pct(G[s].comma * 100)))],
      ['<i>стиль:</i> сленг на 1000 слов', ...M.people.map(s => f1(G[s].slang_per1000))],
      ['<i>стиль:</i> с заглавной буквы', ...M.people.map(s => (G[s].cap == null ? '—' : pct(G[s].cap * 100)))],
      ['<i>стиль:</i> сообщений строчными', ...M.people.map(s => pct(R.pp[s].lower / Math.max(R.pp[s].text_msgs, 1) * 100))],
      ['частые ошибки', ...M.people.map(s => G[s].examples.most(4).map(x => esc(x[0])).join(', ') || '—')],
    ]);
    const fps = M.main.map(s => { const p = M.fp[s]; return `<div class="fpc"><p class="ph">${pname(M, s)}</p>${p.archetype ? `<p class="arch">${esc(p.archetype.name)}</p><p class="note">${esc(p.archetype.why)}</p>` : ''}
<dl>${[['слов в сообщении', f1(p.avgWords)], ['медиана', f1(p.medianWords)], ['сообщений подряд', f1(p.burst)], ['рекорд подряд', fmt(p.maxBurst)], ['пик', `${pad(p.peakHour)}:00`], ['ответ (медиана)', p.reply != null ? fmtDur(p.reply) : '—'],
  ['эмодзи', p.emoji.map(e => esc(e[0])).join(' ') || '—'], ['смех', p.laugh ? esc(p.laugh[0]) : '—'], ['приветствие', p.greeting ? esc(p.greeting[0]) : '—'], ['согласие', p.agree ? esc(p.agree[0]) : '—'],
  ['«)» на 100 сообщ.', f1(p.punct.brackets)], ['«…» на 100 сообщ.', f1(p.punct.dots)], ['«!» на 100 сообщ.', f1(p.punct.excl)], ['ставит точку/знак в конце', pct(p.punct.end * 100)]].map(([k, x]) => `<dt>${k}</dt><dd>${x}</dd>`).join('')}</dl></div>`; }).join('');
    const C = M.couple;
    const cl = C ? `${C.words.length ? rowsTable(['слово', ...M.main.slice(0, 2).map(s => esc(M.names[s])), 'редкость'], C.words.map(x => [esc(x.w), fmt(x.a), fmt(x.b), x.rarity === 1 ? 'нет в частотном словаре' : 'редкое'])) : ''}${C.phrases.length ? `<p class="kicker" style="margin-top:14px">общие фразы</p>${rowsTable(['фраза', ...M.main.slice(0, 2).map(s => esc(M.names[s]))], C.phrases.map(x => [`«${esc(x.w)}»`, fmt(x.a), fmt(x.b)]))}` : ''}` : '<p class="note">Нужно хотя бы два участника.</p>';
    const S = M.sync;
    const sy = !S ? '<p class="note">Нужно хотя бы два участника.</p>' : S.lowData ? '<p class="note">Мало текста для сравнения (нужно хотя бы 200 значимых слов у каждого).</p>' :
      rowsTable(['показатель', 'значение', 'как считается'], [['индекс', `<b>${S.index}%</b>`, '35% Жаккар + 25% косинус + 20% стиль + 20% время'], ['Жаккар', pct(S.jaccard * 100), 'пересечение 200 самых частых слов ÷ объединение'], ['косинус частот', pct(S.cosine * 100), 'сходство нормированных частот слов'],
        ['длина сообщений', pct(S.style.length * 100), 'меньшее ÷ большее'], ['эмодзи', pct(S.style.emoji * 100), 'меньшее ÷ большее на сообщение'], ['смех', pct(S.style.laugh * 100), ''], ['вопросы', pct(S.style.questions * 100), ''], ['часы активности', pct(S.hourSim * 100), 'косинус распределений по часам']]);
    v.innerHTML = `<div class="vgrid">${block('Слова', lemmaSw + words, M.lemma ? 'Нормализация — локальный стеммер (Snowball для русского, свой для каждого другого языка): «котик», «котика», «котику» → одна группа, «jonim», «jonimga», «jonimni» — тоже; показывается самая частая форма. Иногда объединяет лишнее или не объединяет нужное.' : 'Каждая словоформа считается отдельно.')}
${block('Характерные слова · Log-Odds', lo, 'Log-Odds с информативным априорным распределением (Monroe и др., 2008): насколько чаще слово у этого человека, чем у собеседника, с поправкой на объём текста. z > 1,96 — заметная разница.')}
${block('Фразы', ph, 'Фразы из 2–3 слов внутри одного предложения. Слова по разные стороны от знака препинания или удалённого слова не склеиваются.')}
${block('Слова-паразиты', fil, 'Включая многословные: «как бы», «на самом деле», «в общем». Список можно изменить в настройках анализа.')}
${block('Грамотность · эвристика', gr, 'Это не проверка орфографии. Ищутся частые ошибки по словарю, «что то» без дефиса и «ты хочеш» без ь. Сленг, строчные буквы и сокращения — стиль, за них баллы не снимаются.')}
${block('Речевой отпечаток', `<div class="fpw">${fps}</div>`)}
${block('Язык пары', cl, 'Слова, которые часто пишут оба и которые редки в общем русском языке (по частотному словарю FrequencyWords). Мы не утверждаем, что вы их придумали.')}
${block('Синхронность', sy, 'Сходство словаря и манеры письма. Это не психологическая совместимость и не оценка отношений.')}</div>`;
    v.querySelectorAll('[data-lem]').forEach(b => { b.onclick = () => { settings.lemma = b.dataset.lem === '1'; saveSettings(); rebuildModel(); showTab('lingo', true); }; });
  },

  topics(v) {
    const M = state.M, T = M.topics, E = M.emo;
    const t = rowsTable(['тема', 'сообщений', 'доля', ...M.people.map(s => esc(M.names[s]))], T.rows.map(r => [esc(r.k), fmt(r.n), pct(r.share * 100), ...M.people.map(s => fmt(r.per[s]))]));
    const tm = T.byMonth.filter(x => x[1]).map(([mk, x]) => `<span class="chip">${mkLabel(mk)}: <b>${esc(x[0])}</b></span>`).join(' ');
    const ebar = `<div class="ebar">${E.rows.map(r => `<span style="--c:${r.color};flex:${r.share}" data-tip="${esc(r.k)}: ${pct(r.share * 100)}"></span>`).join('')}</div>`;
    const et = rowsTable(['эмоция', 'маркеров', 'доля', ...M.people.map(s => esc(M.names[s]))], E.rows.map(r => [`<span class="sw" style="--c:${r.color}"></span> ${esc(r.k)}`, fmt(r.n), pct(r.share * 100), ...M.people.map(s => fmt(r.per[s]))]));
    const em = `<div class="emonths">${E.byMonth.map(([mk, sh]) => `<div data-tip="${esc(mkLabel(mk))}"><div class="ebar v">${Object.entries(sh).map(([k, x]) => `<span style="--c:${EMOTION_COLORS[k] || '#999'};flex:${x}"></span>`).join('')}</div><small>${MON[mk % 12]}</small></div>`).join('')}</div>`;
    v.innerHTML = `<div class="vgrid">${block('Темы разговоров', t + (tm ? `<p class="kicker" style="margin-top:16px">главная тема месяца</p><div class="chips">${tm}</div>` : ''), `Тема определяется по ключевым словам. Сообщение может относиться к нескольким темам или ни к одной — ${pct(T.untagged * 100)} сообщений без явной темы, и их никуда не приписываем.`)}
${block('Эмоциональная палитра', ebar + et + `<p class="kicker" style="margin-top:16px">по месяцам</p>` + em, 'Считаются явные слова и эмодзи («ура», «бесит», «прости», 😢). Ирония, контекст и тон не учитываются. Это не диагноз и не оценка чувств или отношений.')}</div>`;
  },

  memories(v) {
    const M = state.M, R = M.R, hidden = new Set(hiddenIds());
    const dateV = v.dataset.date || isoDay(Math.floor(Date.now() / DAY));
    const [, mm, dd] = dateV.split('-').map(Number);
    const otd = R.real.filter(m => dMonth(m.day) === mm - 1 && dDate(m.day) === dd && memoryOk(m, hidden)).slice(0, 30);
    const list = arr => arr.length ? arr.map(m => msgCard(M, m)).join('') : '<p class="note">Ничего не нашлось.</p>';
    const tl = `<ol class="tline">${M.tl.map(e => `<li><time>${e.day != null ? fdate(e.day, true) : ''}</time><b>${esc(e.title)}</b>${e.text ? ` — ${esc(e.text)}` : ''}</li>`).join('')}</ol>`;
    const quotesOff = !M.quotes;
    v.innerHTML = `<div class="vgrid">${block('История', tl, 'Первое сообщение экспорта — не обязательно начало знакомства.')}
${block('В этот день', quotesOff ? '<p class="note">Цитаты выключены в настройках обезличивания.</p>' : `<label class="inl">Дата <input type="date" id="memDate" value="${esc(dateV)}"></label>${list(otd)}`, 'Сообщения с телефонами, адресами, ссылками, паролями и длинными числами не показываются.')}
${block('Признания', quotesOff ? '' : list(M.mem.love.filter(m => !hidden.has(m.id))))}
${block('Скрытые сообщения', `<p>Скрыто: <b>${hidden.size}</b>. Скрытые сообщения не попадают в воспоминания, цитаты и викторину.</p>${hidden.size ? '<button class="btn ghost sm" id="unhide">Вернуть все</button>' : ''}`, 'Сохраняются только номера сообщений, не их текст.')}</div>`;
    const d = v.querySelector('#memDate'); if (d) d.onchange = () => { v.dataset.date = d.value; VIEWS.memories(v); };
    v.addEventListener('click', onHideClick);
    const u = v.querySelector('#unhide'); if (u) u.onclick = () => { settings.hidden[state.chatKey] = []; saveSettings(); rebuildModel(); showTab('memories', true); };
  },

  compare(v) {
    const M = state.M, C = M.cmp;
    const unit = v.dataset.unit || 'month', metric = v.dataset.metric || 'msgs';
    const evo = evolution(M.R, unit);
    const lbl = { msgs: 'сообщений', words: 'слов', love: 'признаний', laugh: 'смеха', cute: 'нежностей', night: 'ночных', voice: 'голосовых, мин', q: 'вопросов' };
    let cmpHtml = '<p class="note">Период слишком короткий для сравнения.</p>';
    if (C) {
      cmpHtml = rowsTable(['в день', esc(C.A.label), esc(C.B.label), 'изменение'], C.metrics.map(m => [lbl[m.k], f2(m.a), f2(m.b), m.change == null ? '—' : `<b class="${m.change > 0 ? 'up' : 'dn'}">${m.change > 0 ? '+' : ''}${Math.round(m.change * 100)}%</b>`]))
        + `<div class="cols" style="margin-top:14px"><div><p class="ph">новые слова</p><p>${C.appeared.map(x => esc(x[0])).join(', ') || '—'}</p></div><div><p class="ph">ушедшие слова</p><p>${C.faded.map(x => esc(x[0])).join(', ') || '—'}</p></div></div>`;
    }
    const mx = Math.max(1e-9, ...evo.map(e => e.perDay[metric]));
    const chart = `<div class="evo">${evo.map(e => `<div class="${e.partial ? 'pt' : ''}" data-tip="${esc(e.label)}\n${f2(e.perDay[metric])} в день${e.partial ? '\nнеполный период' : ''}"><i style="height:${(e.perDay[metric] / mx * 100).toFixed(1)}%"></i><small>${esc(unit === 'month' ? MON[e.k % 12] : e.label)}</small></div>`).join('')}</div>`;
    const Y = M.yoy;
    const yoyHtml = Y ? `<div class="yoyhead"><div><small>${Y.P}</small><b>${f1(Y.main.a)}</b></div><span>→</span><div><small>${Y.Y}</small><b>${f1(Y.main.b)}</b></div><em class="${Y.main.change == null || Y.main.change >= 0 ? 'up' : 'dn'}">${chgPct(Y.main.change)}</em><p>сообщений в день</p></div>`
      + rowsTable(['', String(Y.P), String(Y.Y), 'изменение'], Y.rows.map(r => [r.label, r.f(r.a), r.f(r.b), r.change == null ? '—' : `<b class="${r.change > 0 ? 'up' : 'dn'}">${chgPct(r.change)}</b>`]))
      + `<div class="cols" style="margin-top:14px"><div><p class="ph">слова ${Y.Y} года</p><p>${Y.newWords.map(x => esc(x[0])).join(', ') || '—'}</p></div><div><p class="ph">остались в ${Y.P}</p><p>${Y.fadedWords.map(x => esc(x[0])).join(', ') || '—'}</p></div></div>`
      + (Y.people.length > 1 ? rowsTable(['кто', String(Y.P), String(Y.Y), 'в день'], Y.people.slice(0, 12).map(p => [anA(M, p.sid), fmt(p.a), fmt(p.b), p.a ? chgPct(p.rb / p.ra - 1) : 'новый'])) : '')
      : '<p class="note">Для сравнения нужен прошлый год: хотя бы 60 дней и 50 сообщений в загруженных экспортах.</p>';
    v.innerHTML = `<div class="vgrid">${block('Этот год против прошлого', yoyHtml, 'Сравниваются все загруженные сообщения выбранного года и предыдущего, в пересчёте на день. Если экспорт начинается или заканчивается посреди года, считаются только дни внутри экспорта.')}
${block(C && C.mode === 'halves' ? 'Как всё изменилось: первая и вторая половина периода' : 'Как всё изменилось', cmpHtml, 'Всё пересчитано на один день, поэтому неполный год или половина сравниваются честно. Для сравнения годов выберите период «вся история».')}
${block('Динамика', `<div class="seg">${[['month', 'Месяцы'], ['quarter', 'Кварталы'], ['year', 'Годы']].map(([k, n]) => `<button data-unit="${k}" aria-pressed="${k === unit}">${n}</button>`).join('')}</div>
<select id="evoMetric">${Object.entries(SERIES_KEYS).map(([k, x]) => `<option value="${k}"${k === metric ? ' selected' : ''}>${x[0]}</option>`).join('')}</select>${chart}
${rowsTable(['период', 'дней', 'всего', 'в день'], evo.map(e => [esc(e.label) + (e.partial ? ' <small>неполный</small>' : ''), fmt(e.days), fmt(Math.round(e.total[metric])), f2(e.perDay[metric])]))}`, 'Неполные периоды (меньше 80% дней) отмечены штриховкой.')}</div>`;
    v.querySelectorAll('[data-unit]').forEach(b => { b.onclick = () => { v.dataset.unit = b.dataset.unit; VIEWS.compare(v); }; });
    v.querySelector('#evoMetric').onchange = e => { v.dataset.metric = e.target.value; VIEWS.compare(v); };
  },

  quiz(v) { Quiz.render(v); },
  metrics(v) { MetricsView.render(v); },

  present(v) {
    const deck = state.deck, slides = deckSlides(state.M, deck);
    v.innerHTML = `<section class="panel"><h3>Презентация в стиле Stories</h3>
<div class="form">
  <div class="field"><label>Формат</label><select id="pFmt">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}"${k === deck.fmt ? ' selected' : ''}>${f.name}</option>`).join('')}</select></div>
  <div class="field"><label>Оформление</label><select id="pMode">${Object.entries(MODES).map(([k, m]) => `<option value="${k}"${k === deck.mode ? ' selected' : ''}>${m.name}</option>`).join('')}</select></div>
  <div class="field"><label>Секунд на слайд в автопоказе</label><select id="pDur">${[3, 5, 6, 8, 12, 20].map(s => `<option${s === settings.duration ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
  <div class="field"><label><input type="checkbox" id="pMotion" ${document.body.classList.contains('nomotion') ? '' : 'checked'}> анимации</label><small>Если в системе включено «уменьшить движение», анимаций не будет.</small></div>
</div>
<div class="actions"><button class="btn" id="pStart">▶ Начать</button><button class="btn ghost" id="pAuto">Автопоказ</button><span class="hint">← → листать · пробел — пауза · F — полный экран · T — все слайды · Esc — выход. На телефоне — свайпы и касания.</span></div></section>
<section class="panel"><h3>${slides.length} ${plural(slides.length, ['слайд', 'слайда', 'слайдов'])}</h3><div class="thumbs" id="pThumbs"></div></section>
<section class="panel" id="pExport"></section>`;
    const host = v.querySelector('#pThumbs');
    host.innerHTML = slides.map((s, i) => `<button class="thumb" data-i="${i}" title="${esc(s.title)}"><span class="th-h"></span><em>${i + 1}. ${esc(s.title)}</em></button>`).join('');
    const tw = deck.fmt === '169' ? 220 : 130;
    host.querySelectorAll('.th-h').forEach((h, i) => mountFrame(h, slides[i].html, tw, 240));
    host.addEventListener('click', e => { const b = e.target.closest('.thumb'); if (b) openPresentation(+b.dataset.i); });
    v.querySelector('#pStart').onclick = () => openPresentation(0, false);
    v.querySelector('#pAuto').onclick = () => openPresentation(0, true);
    v.querySelector('#pFmt').onchange = e => { deck.fmt = e.target.value; saveSettings(); VIEWS.present(v); };
    v.querySelector('#pMode').onchange = e => { deck.mode = e.target.value; saveSettings(); VIEWS.present(v); };
    v.querySelector('#pDur').onchange = e => { settings.duration = +e.target.value; saveSettings(); };
    v.querySelector('#pMotion').onchange = e => { document.body.classList.toggle('nomotion', !e.target.checked); saveSettings(); };
    exportPanel(v.querySelector('#pExport'));
  },

  builder(v) {
    v.innerHTML = '<section class="panel" id="bWrap"></section><section class="panel" id="bExport"></section>';
    Builder.render(v.querySelector('#bWrap'));
    exportPanel(v.querySelector('#bExport'));
  },

  settings(v) {
    const p = CUSTOM_PALETTE;
    const contrastNote = () => { const c1 = contrast(p.fg, p.bg), c2 = contrast(p.a, p.bg), c3 = contrast(p.b, p.bg); return `Контраст текста ${f1(c1)}:1 ${c1 >= 4.5 ? '✓' : '— мало, нужно ≥ 4,5'} · участник 1: ${f1(c2)}:1 ${c2 >= 2.2 ? '✓' : '— плохо видно'} · участник 2: ${f1(c3)}:1 ${c3 >= 2.2 ? '✓' : '— плохо видно'}`; };
    v.innerHTML = `<div class="vgrid">
<section class="panel blk"><h3>Оформление</h3><div class="form">
  <div class="field"><label>Режим по умолчанию</label><select id="sMode">${Object.entries(MODES).map(([k, m]) => `<option value="${k}"${k === state.deck.mode ? ' selected' : ''}>${m.name}</option>`).join('')}</select></div>
  <div class="field"><label><input type="checkbox" id="sMotion" ${document.body.classList.contains('nomotion') ? '' : 'checked'}> анимации в презентации</label></div>
</div>
<p class="kicker" style="margin-top:16px">своя палитра (режим «Своя палитра»)</p>
<div class="pal-ed">${[['bg', 'фон'], ['fg', 'текст'], ['mut', 'второстепенный'], ['a', 'участник 1'], ['b', 'участник 2'], ['c', 'акцент']].map(([k, n]) => `<label><input type="color" data-pc="${k}" value="${p[k]}"> ${n}</label>`).join('')}</div>
<p class="note" id="sContrast">${contrastNote()}</p>
<div class="palgrid">${Object.entries(PALETTES).map(([k, x]) => `<button class="pchip" data-copy="${k}" style="${palStyle(x)}" title="Взять за основу"><b>Аа</b><i></i><i></i><span>${esc(x.name)}</span></button>`).join('')}</div></section>
<section class="panel blk"><h3>Обезличивание</h3><div class="form">
  <div class="field"><label>Имена в отчёте и картинках</label><select id="sAnon"><option value="none">как есть</option><option value="initials">только инициалы</option><option value="generic">«Участник 1», «Участник 2»</option></select></div>
  <div class="field"><label><input type="checkbox" id="sQuotes" ${settings.quotes ? 'checked' : ''}> показывать цитаты из переписки</label><small>Выключите, если будете публиковать картинки: пропадут кадр «В этот день» и цитаты в викторине.</small></div>
</div></section>
<section class="panel blk"><h3>Анализ</h3><p>Период, часовой пояс, начало дня, границы экспорта, игнор-лист и слова-паразиты меняются в настройках анализа.</p>
<div class="actions"><button class="btn ghost" id="sSetup">Открыть настройки анализа</button></div></section>
<section class="panel blk"><h3>Данные и приватность</h3>
<p>Переписка хранится только в памяти этой вкладки и исчезает, когда вы её закрываете. В браузере сохраняются лишь настройки: оформление, раскладка презентации, свои метрики и номера скрытых сообщений.</p>
<div class="actions"><button class="btn ghost clearAll2">Очистить данные и настройки</button></div></section></div>`;
    v.querySelector('#sAnon').value = settings.anon;
    v.querySelector('#sMode').onchange = e => { state.deck.mode = e.target.value; settings.mode = e.target.value; saveSettings(); };
    v.querySelector('#sMotion').onchange = e => { document.body.classList.toggle('nomotion', !e.target.checked); saveSettings(); };
    v.querySelector('#sAnon').onchange = e => { settings.anon = e.target.value; saveSettings(); rebuildModel(); renderShellHead(); state.views = { settings: true }; };
    v.querySelector('#sQuotes').onchange = e => { settings.quotes = e.target.checked; saveSettings(); rebuildModel(); state.views = { settings: true }; };
    v.querySelectorAll('[data-pc]').forEach(inp => { inp.oninput = () => { CUSTOM_PALETTE[inp.dataset.pc] = inp.value; v.querySelector('#sContrast').textContent = contrastNote(); saveSettings(); }; });
    v.querySelectorAll('[data-copy]').forEach(b => { b.onclick = () => { Object.assign(CUSTOM_PALETTE, PALETTES[b.dataset.copy], { name: 'Своя' }); state.deck.mode = 'custom'; saveSettings(); VIEWS.settings(v); }; });
    v.querySelector('#sSetup').onclick = () => { $('#shell').hidden = true; $('#landing').hidden = false; $('#setup').scrollIntoView(); };
    v.querySelector('.clearAll2').onclick = clearAll;
  },
};

function onHideClick(e) {
  const b = e.target.closest('[data-hide]'); if (!b) return;
  const list = settings.hidden[state.chatKey] = settings.hidden[state.chatKey] || [];
  list.push(+b.dataset.hide); saveSettings(); rebuildModel(); showTab(state.tab, true);
}

// ── панель экспорта ──
function exportPanel(host) {
  const deck = state.deck, f = FORMATS[deck.fmt], vs = videoSupport();
  host.innerHTML = `<h3>Скачать</h3>
<div class="form">
  <div class="field"><label>Формат кадров</label><select data-e="fmt">${Object.entries(FORMATS).map(([k, x]) => `<option value="${k}"${k === deck.fmt ? ' selected' : ''}>${x.name}</option>`).join('')}</select></div>
  <div class="field"><label>Размер PNG</label><select data-e="size">${f.sizes.map(([w, h], i) => `<option value="${i}">${w}×${h}${i ? ' (чётче, файлы больше)' : ''}</option>`).join('')}</select></div>
  <div class="field"><label><input type="checkbox" data-e="safe"> безопасный режим</label><small>Медленнее и в меньшем размере — для старых телефонов и Safari, если картинки получаются пустыми.</small></div>
</div>
<div class="actions">
  <button class="btn" data-x="zip">Все кадры PNG (.zip)</button>
  <button class="btn ghost" data-x="pdf">PDF</button>
  <button class="btn ghost" data-x="html">HTML-презентация</button>
  <button class="btn ghost" data-x="dash">Дашборд (.html)</button>
  <button class="btn ghost" data-x="json">Статистика (.json)</button>
  <button class="btn ghost" data-x="csv">По дням (.csv)</button>
  <button class="btn ghost" data-x="csvm">По месяцам (.csv)</button>
  ${vs ? '<button class="btn ghost" data-x="video">Видео-слайдшоу</button>' : ''}
</div>
${state.M.soc ? `<h4>Социальная аналитика</h4><div class="actions">
  <button class="btn ghost" data-x="s-social">Social Wrapped (.json)</button>
  <button class="btn ghost" data-x="s-people">Участники (.csv)</button>
  ${state.M.soc.multiPlat ? '<button class="btn ghost" data-x="s-platforms">Сравнение мессенджеров (.csv)</button>' : ''}
  ${state.M.soc.inter.edges.length ? '<button class="btn ghost" data-x="s-matrix">Карта взаимодействий (.csv)</button><button class="btn ghost" data-x="s-galaxy">Галактика (.svg)</button>' : ''}
  ${state.M.noms.length ? '<button class="btn ghost" data-x="s-noms">Номинации (.csv)</button>' : ''}
</div>` : ''}
<div class="field" style="margin-top:14px"><label><input type="checkbox" data-e="pub"> безопасная публикация</label><small>Во всех файлах, включая JSON и CSV: имена → «Участник N», без прозвищ, цитат, названий чатов, телефонов, ссылок и чувствительных тем.</small></div>
<p class="note">${vs ? 'Видео записывается в реальном времени (3 секунды на кадр) и без анимаций внутри кадров. ' : 'Видео в этом браузере не записывается — соберите ролик из PNG в CapCut или iMovie. '}PDF открывает окно печати: выберите «Сохранить как PDF». Safari может игнорировать размер страницы — тогда используйте PNG.
В файлы попадают только готовые кадры и цифры, без переписки.</p>
<p class="status" data-e="st"></p>`;
  const st = host.querySelector('[data-e="st"]');
  host.querySelector('[data-e="fmt"]').onchange = e => { deck.fmt = e.target.value; saveSettings(); exportPanel(host); };
  host.addEventListener('click', async e => {
    const x = e.target.dataset.x; if (!x) return;
    const pub = host.querySelector('[data-e="pub"]').checked, PM = pub ? safeModel(state.M) : state.M;
    const slides = deckSlides(PM, pub ? safeDeck(deck) : deck), safe = host.querySelector('[data-e="safe"]').checked;
    const size = FORMATS[deck.fmt].sizes[+host.querySelector('[data-e="size"]').value];
    try {
      if (x === 'zip') await runBusy('Рисую картинки…', () => exportImages(slides, size, { safe, progress: (i, n) => busy(`Рисую картинку ${i + 1} из ${n}…`, i / n) }));
      else if (x === 'pdf') exportPDF(slides, deck.fmt);
      else if (x === 'html') await runBusy('Собираю презентацию…', () => exportPresentationHTML(slides));
      else if (x === 'dash') { if (pub) throw new Error('Дашборд содержит цитаты и имена — в безопасном режиме он не выгружается. Используйте PNG, PDF или JSON.'); if (!state.views.analytics) VIEWS.analytics($('#v-analytics')); state.views.analytics = true; exportDashboardHTML(); }
      else if (x === 'json') download(new Blob([JSON.stringify(pub ? scrubJSON(modelJSON(PM)) : modelJSON(PM), null, 2)], { type: 'application/json' }), exportName('json', '-stats' + (pub ? '-safe' : '')));
      else if (x.startsWith('s-')) exportSocial(x.slice(2), state.M, pub);
      else if (x === 'csv') download(new Blob([daysCSV(Object.assign({}, PM.R, { names: PM.names }))], { type: 'text/csv' }), exportName('csv', '-days'));
      else if (x === 'csvm') download(new Blob([monthsCSV(PM)], { type: 'text/csv' }), exportName('csv', '-months'));
      else if (x === 'video') await runBusy('Готовлю видео…', () => exportVideo(slides, deck.fmt, 3, t => busy(t)));
      st.textContent = 'Готово ✓';
    } catch (err) { st.textContent = err.message; }
  });
}
