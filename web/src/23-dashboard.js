// ───────────────────────────── дашборд ─────────────────────────────
const QUOTE_SVG = '<svg class="q" viewBox="0 0 46 34" aria-hidden="true"><path d="M10 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10A10 10 0 0 1 10 0zm24 0a10 10 0 0 1 10 10c0 10-6 19-15 24l-2-4c4-3 7-7 7-10a10 10 0 0 1 0-20z" fill="currentColor"/></svg>';

function renderDashboard(S, opt) {
  const people = S.people, P = S.pp;
  const nm = s => S.names[s] || s;
  const color = Object.fromEntries(people.map((s, i) => [s, `var(--c${Math.min(i, 5)})`]));
  const sw = s => `<span class="sw" style="--c:${color[s]}"></span>`;
  const two = people.length > 1;
  const yS = dYear(S.start), yE = dYear(S.end);
  const yearLbl = yS === yE ? String(yS) : `${yS}–${yE}`;
  const title = opt.title || people.slice(0, 3).map(s => nm(s).toLowerCase()).join(' + ');
  const cards = [];
  const card = (body, wide = false) => cards.push([body, wide]);
  const sum = f => people.reduce((a, s) => a + f(s), 0);
  const maxBy = f => people.reduce((a, s) => (f(s) > f(a) ? s : a), people[0]);

  const big = (num, unit = '', small = false) => {
    const n = String(num).replace(/\u202f/g, ' ').length;
    const size = Math.min(small ? 17 : 25, (unit ? 58 : 92) / Math.max(n * 0.6, 1));
    return `<div class="big"><span class="num" style="font-size:${size.toFixed(1)}cqi">${num}</span>${unit ? `<span class="unit">${unit}</span>` : ''}</div>`;
  };
  const legend = items => '<ul class="legend">' + items.map(([cls, style, text]) => `<li><span class="sw ${cls}" style="${style}"></span>${text}</li>`).join('') + '</ul>';
  const legendP = f => legend(people.map(s => ['', `--c:${color[s]}`, f(s)]));
  const splitBar = vals => {
    const tot = people.reduce((a, s) => a + (vals[s] || 0), 0) || 1;
    return '<div class="split">' + people.filter(s => vals[s]).map(s =>
      `<span style="--c:${color[s]};flex:${vals[s]}" data-tip="${esc(nm(s))}: ${fmt(vals[s])} · ${Math.round(vals[s] / tot * 100)}%"></span>`).join('') + '</div>';
  };
  const vsTable = rows => {
    const ths = people.map(s => `<th class="p">${sw(s)} ${esc(nm(s))}</th>`).join('');
    const body = rows.map(([label, vals, f, hi]) => {
      const vs = people.map(s => vals[s]).filter(v => v != null);
      const mx = Math.max(0, ...vs) || 1;
      let best = null;
      if (hi != null && vs.length) {
        const target = hi ? Math.max(...vs) : Math.min(...vs);
        const winners = people.filter(s => vals[s] === target);
        if (winners.length === 1) best = winners[0];
      }
      const tds = people.map(s => {
        const v = vals[s];
        if (v == null) return '<td class="v">—</td>';
        const w = Math.max(2, v / mx * 100);
        return `<td class="v${s === best ? ' w' : ''}">${f(v)}<span class="mb" style="--c:${color[s]};width:${w.toFixed(0)}%"></span></td>`;
      }).join('');
      return `<tr><td>${label}</td>${tds}</tr>`;
    }).join('');
    return `<table class="vs"><thead><tr><th></th>${ths}</tr></thead><tbody>${body}</tbody></table>`;
  };
  const by = (f, vf = fmt) => Object.fromEntries(people.map(s => [s, vf === null ? f(s) : f(s)]));
  const wordList = (items, perPerson, n = 10) => {
    items = items.slice(0, n);
    if (!items.length) return '<p class="note">пусто</p>';
    const mx = Math.max(...items.map(x => x[1])) || 1;
    return '<ol class="wl">' + items.map(([w, c]) => {
      let bar, tip;
      if (perPerson) {
        const pc = perPerson[w] || new Counter();
        bar = people.filter(s => pc.g(s)).map(s => `<i style="--c:${color[s]};width:${(pc.g(s) / mx * 100).toFixed(1)}%"></i>`).join('');
        tip = people.map(s => `${nm(s)}: ${fmt(pc.g(s))}`).join('\n');
      } else { bar = `<i style="--c:var(--ink2);width:${(c / mx * 100).toFixed(1)}%"></i>`; tip = `${w}: ${fmt(c)}`; }
      return `<li data-tip="${esc(w)}\n${esc(tip)}"><span class="w">${esc(w)}</span><span class="c">${fmt(c)}</span><span class="mb">${bar}</span></li>`;
    }).join('') + '</ol>';
  };
  const personLists = (counters, n = 8) => {
    const mx = Math.max(1, ...people.map(s => (counters[s].most(1)[0] || [0, 0])[1]));
    return '<div class="cols">' + people.map(s => {
      const lis = counters[s].most(n).map(([w, c]) => `<li data-tip="${esc(nm(s))} · ${esc(w)}: ${fmt(c)}"><span class="w">${esc(w)}</span><span class="c">${fmt(c)}</span><span class="mb"><i style="--c:${color[s]};width:${(c / mx * 100).toFixed(1)}%"></i></span></li>`).join('');
      return `<div><p class="ph">${sw(s)}${esc(nm(s))}</p>${lis ? `<ol class="wl">${lis}</ol>` : '<p class="note">ни разу</p>'}</div>`;
    }).join('') + '</div>';
  };
  const dayTip = d => {
    const D = S.byDay.get(d);
    const lines = [`${fdate(d, true)}, ${WEEKDAYS_FULL[dWeekday(d)]}`];
    if (!D.first) { lines.push('тишина'); return lines.join('\n'); }
    lines.push(`первым: ${nm(D.first)} в ${hm(D.firstT)}`);
    people.forEach(s => lines.push(`${nm(s)}: ${D.cnt.g(s)} сообщ. · ${D.words.g(s)} слов`));
    return lines.join('\n');
  };
  const dayGrid = colorOf => {
    const multi = yS !== yE; let rows = '';
    let y = yS, m = dMonth(S.start);
    while (y * 12 + m <= yE * 12 + dMonth(S.end)) {
      let cells = '';
      for (let dd = 1; dd <= 31; dd++) {
        const d = dayOf(y, m, dd);
        if (dMonth(d) !== m) break;
        if (d < S.start || d > S.end) { cells += '<i class="dot x"></i>'; continue; }
        const [cls, style] = colorOf(d);
        cells += `<i class="dot ${cls}" style="${style}" data-tip="${esc(dayTip(d))}"></i>`;
      }
      rows += `<span class="ml">${MON[m]}${multi ? ' ' + String(y).slice(2) : ''}</span><div class="dots">${cells}</div>`;
      if (++m > 11) { m = 0; y++; }
    }
    return `<div class="dg">${rows}</div>`;
  };
  const tile = (n, label, sub) => `<div class="tile"><span class="tn">${n}</span><span class="tl">${label}</span><span class="ts">${sub}</span></div>`;
  const byTxt = (key, f = fmt) => people.map(s => `${esc(nm(s))} ${f(P[s][key])}`).join(' · ');

  // 1. обложка
  const silent = S.silent.length, daysActive = S.daysTotal - silent;
  card(`<p class="kicker">итоги ${yearLbl}</p>${big(fmt(S.total))}
<h2>${plural(S.total, MSGS)} друг другу</h2>
${splitBar(by(s => P[s].msgs))}
${legendP(s => `${fmt(P[s].msgs)} — ${esc(nm(s))}`)}
<div class="foot sm">${fdate(S.start, true)} — ${fdate(S.end, true)} · ${fmt(S.total / Math.max(S.daysTotal, 1))} в день в среднем ·
${fmt(S.totalFwd)} ${plural(S.totalFwd, ['репост', 'репоста', 'репостов'])} не в счёт</div>`);

  // 2. кто первым
  card(`${big(daysActive, `${plural(daysActive, DAYS)}<br>из ${S.daysTotal}`)}
${dayGrid(d => { const f = S.byDay.get(d).first; return f ? ['', `--c:${color[f]}`] : ['e', '']; })}
${legend([...people.map(s => ['', `--c:${color[s]}`, `${S.firstCnt.g(s)} ${plural(S.firstCnt.g(s), DAYS)} первым — ${esc(nm(s))}`]),
    ['e', '', `${silent} ${plural(silent, DAYS)} тишины`]])}
<div class="foot">кто написал первым каждый день</div>
<p class="note">День начинается в ${pad(opt.dayStart)}:00 — ночные переписки засчитываются вчерашнему дню.</p>`);

  // 3. кто больше
  const lead = maxBy(s => S.winCnt.g(s));
  const wl = people.map(s => ['', `--c:${color[s]}`, `${S.winCnt.g(s)} ${plural(S.winCnt.g(s), DAYS)} больше пишет ${esc(nm(s))}`]);
  if (S.winCnt.g('tie')) wl.push(['t', '', `${S.winCnt.g('tie')} — ничья`]);
  card(`${big(S.winCnt.g(lead), `${plural(S.winCnt.g(lead), DAYS)}<br>лидер — ${esc(nm(lead))}`, true)}
${dayGrid(d => { const w = S.byDay.get(d).winner; return !w ? ['e', ''] : w === 'tie' ? ['t', ''] : ['', `--c:${color[w]}`]; })}
${legend(wl)}
<div class="foot">кто больше писал каждый день</div>
<p class="note">Сравнение ${opt.dailyMetric === 'words' ? 'по словам' : 'по сообщениям'}. Наведи на точку — там всё по дню. Полная таблица по дням — внизу страницы.</p>`);

  // 4. болтовня
  const tw = sum(s => P[s].words);
  card(`<p class="kicker">болтовня</p>${big(fmt(tw), plural(tw, ['слово', 'слова', 'слов']), true)}
${vsTable([
    ['сообщений', by(s => P[s].msgs), fmt, true],
    ['слов', by(s => P[s].words), fmt, true],
    ['символов', by(s => P[s].chars), fmt, true],
    ['слов в сообщении', by(s => P[s].words / Math.max(P[s].text_msgs, 1)), f1, true],
    ['сообщений подряд (в среднем)', by(s => mean(S.turnLen[s])), f1, true],
    ['уникальных слов', by(s => S.allWordsBy[s].size), fmt, true],
    ['ответов (reply)', by(s => P[s].replies), fmt, true],
    ['отредактировано', by(s => P[s].edited), fmt, true],
    ['репостов', by(s => P[s].fwd), fmt, true],
  ])}
<p class="note">Это примерно ${fmt(Math.round(tw / 250))} ${plural(Math.round(tw / 250), ['страница', 'страницы', 'страниц'])} книги. «Подряд» — сколько сообщений человек отправляет, пока другой не ответит.</p>`);

  // 5. месяцы
  const mkeys = [...S.months.keys()].sort((a, b) => a - b);
  const mmax = Math.max(1, ...mkeys.flatMap(k => [...S.months.get(k).cnt.values()]));
  const topM = mkeys.reduce((a, k) => (S.months.get(k).cnt.total() > S.months.get(a).cnt.total() ? k : a), mkeys[0]);
  const groups = mkeys.map(k => {
    const C = S.months.get(k).cnt, mx = Math.max(...C.values());
    return '<div class="g">' + people.map(s => {
      const v = C.g(s);
      const lbl = k === topM && v === mx ? `<span class="lbl">${fmt(v)}</span>` : '';
      return `<span class="b" style="--c:${color[s]};height:${(v / mmax * 100).toFixed(1)}%" data-tip="${MONTHS[k % 12]} ${Math.floor(k / 12)}\n${esc(nm(s))}: ${fmt(v)}">${lbl}</span>`;
    }).join('') + '</div>';
  }).join('');
  card(`<p class="kicker">по месяцам</p>
<h2>самый болтливый месяц — ${MONTHS[topM % 12]}: ${fmt(S.months.get(topM).cnt.total())}</h2>
${legend(people.map(s => ['', `--c:${color[s]}`, esc(nm(s))])).replace('class="legend"', 'class="legend" style="display:flex;gap:22px;margin:0 0 6px"')}
<div class="bars">${groups}</div>
<div class="axis">${mkeys.map(k => `<span>${MON[k % 12]}</span>`).join('')}</div>`);

  // 6. час-пик
  const totH = [...Array(24).keys()].map(h => sum(s => S.hours[s][h]));
  const peak = totH.indexOf(Math.max(...totH)), hmax = Math.max(...totH) || 1;
  const cols = totH.map((t, h) => {
    const segs = people.filter(s => S.hours[s][h]).map(s => `<span class="s" style="--c:${color[s]};height:${(S.hours[s][h] / hmax * 100).toFixed(2)}%"></span>`).join('');
    const tip = `${pad(h)}:00–${pad(h)}:59\n` + people.map(s => `${nm(s)}: ${fmt(S.hours[s][h])}`).join('\n');
    return `<div class="g${h === peak ? ' pk' : ''}" data-tip="${esc(tip)}"><div class="stack">${segs}</div>${h === peak ? `<span class="lbl">${fmt(t)}</span>` : ''}</div>`;
  }).join('');
  const hmMax = Math.max(1, ...S.heat.flat());
  let hmHtml = '<span></span>' + [...Array(24).keys()].map(h => `<span class="hl">${h % 3 ? '' : h}</span>`).join('');
  S.heat.forEach((row, wd) => {
    hmHtml += `<span class="cl">${WEEKDAYS[wd]}</span>` + row.map((v, h) =>
      `<span class="cell" style="--p:${v ? Math.round(10 + v / hmMax * 90) : 3}%" data-tip="${WEEKDAYS_FULL[wd]}, ${pad(h)}:00\n${fmt(v)} сообщ."></span>`).join('');
  });
  const wdTot = [...Array(7).keys()].map(i => sum(s => S.weekday[s][i]));
  const topWd = wdTot.indexOf(Math.max(...wdTot));
  const night = sum(s => P[s].night), owl = maxBy(s => P[s].night);
  card(`<p class="kicker">час-пик</p>${big(`${pad(peak)}:00`)}
<h2>чаще всего пишем с ${pad(peak)} до ${pad((peak + 1) % 24)}, а самый активный день недели — ${WEEKDAYS_FULL[topWd]}</h2>
<div class="bars peak">${cols}</div>
<div class="axis">${totH.map((_, h) => `<span>${h % 3 ? '' : h}</span>`).join('')}</div>
<p class="kicker" style="margin-top:26px">день недели × час</p>
<div class="hm">${hmHtml}</div>
<div class="foot sm">${fmt(night)} ${plural(night, MSGS)} между 00:00 и 05:00 — главная сова: ${esc(nm(owl))} (${fmt(P[owl].night)})</div>`, true);

  // 7. любовь
  const love = sum(s => P[s].love_msgs), loveOcc = sum(s => P[s].love_words), hearts = sum(s => P[s].hearts);
  const loveAmb = sum(s => P[s].love_ambiguous), loveNeg = sum(s => P[s].love_negated), loveOther = sum(s => P[s].love_other);
  let flTxt = '';
  const fl = Object.entries(S.firstLove).sort((a, b) => a[1] - b[1]);
  if (fl.length) flTxt = `Первое «люблю» за период: ${esc(nm(fl[0][0]))}, ${fdate(Math.floor(fl[0][1] / DAY))} в ${hm(fl[0][1])}. `;
  const tld = S.loveDays.most(1)[0];
  if (tld) flTxt += `Самый влюблённый день — ${fdate(tld[0])}: ${tld[1]} ${plural(tld[1], ['признание', 'признания', 'признаний'])}.`;
  card(`<p class="kicker">признания в любви</p>${big(fmt(love), plural(love, ['признание', 'признания', 'признаний']))}
${splitBar(by(s => P[s].love_msgs))}
${legendP(s => `${fmt(P[s].love_msgs)} — ${esc(nm(s))}`)}
${vsTable([
    ['сообщений с признанием', by(s => P[s].love_msgs), fmt, true],
    ['неоднозначных («люблю ли…?»)', by(s => P[s].love_ambiguous), fmt, null],
    ['с отрицанием («не люблю»)', by(s => P[s].love_negated), fmt, null],
    ['другое («люблю пиццу»)', by(s => P[s].love_other), fmt, null],
    ['сердечек ❤', by(s => P[s].hearts), fmt, true],
    ['«целую»', by(s => S.ritualBy[s].g('целую')), fmt, true],
    ['«обнимаю»', by(s => S.ritualBy[s].g('обнимаю')), fmt, true],
    ['«скучаю»', by(s => S.ritualBy[s].g('скучаю')), fmt, true],
  ])}
<p class="note">${flTxt} Признание — «люблю/обожаю тебя», «я тебя люблю», «люблю!» без другого объекта, «влюблена в тебя», «love you», «ily», «seni sevaman», «ich liebe dich», «ti amo» и ещё десяток языков, в том числе с ошибками и латиницей («yaxshi koraman», «я тя лю», «ya tebya lyublyu»). Одно сообщение = одно признание. Неоднозначные, «не люблю» и «люблю пиццу» показаны отдельно и в итог не входят. Сердечек: ${fmt(hearts)}.</p>`);

  // 7б. языки — только в многоязычной переписке (в русской карточки нет)
  const LS = languageSummary(S);
  if (LS && LS.multi) {
    const ln = l => esc(langName(l)), p100 = v => `${Math.round(v * 100)}%`;
    const loveAll = LS.love.reduce((a, r) => a + r.n, 0);
    card(`<p class="kicker">языки</p>${big(LS.sig.length, `${plural(LS.sig.length, ['язык', 'языка', 'языков'])}<br>в переписке`)}
<div class="split">${LS.rows.slice(0, 8).map(r => `<span style="--c:${langCol(r.l)};flex:${r.n}" data-tip="${ln(r.l)}: ${fmt(r.n)} · ${p100(r.share)}"></span>`).join('')}</div>
${legend(LS.rows.slice(0, 8).map(r => ['', `--c:${langCol(r.l)}`, `${ln(r.l)} — ${fmt(r.n)} (${p100(r.share)})`]))}
${vsTable([
    ['сообщений с определённым языком', by(s => LS.per[s].known), fmt, null],
    ['языков (от 20 сообщений и 3%)', by(s => LS.per[s].nLangs), fmt, true],
    ['на двух языках сразу', by(s => LS.per[s].mixed), fmt, null],
    ['переключений языка', by(s => LS.per[s].switches), fmt, null],
    ['ответов на языке собеседника, %', by(s => (LS.per[s].echo == null ? null : Math.round(LS.per[s].echo * 100))), v => v + '%', true],
  ])}
<p class="note">${people.map(s => `${esc(nm(s))}: ${LS.per[s].rows.slice(0, 3).map(r => `${ln(r.l)} ${p100(r.share)}`).join(', ') || '—'}`).join('. ')}.
${LS.love.length >= 2 ? ` Признания по языкам: ${LS.love.slice(0, 6).map(r => `${esc(loveLangName(r.l))} — ${fmt(r.n)}`).join(', ')} (всего ${fmt(loveAll)}).` : ''}
Язык сообщения определяется по словам из частотных словарей, буквам (ў ҳ, ä ß, ñ, ı…) и окончаниям. ${fmt(LS.und)} ${plural(LS.und, ['сообщение', 'сообщения', 'сообщений'])} без явного языка («ок», смех, эмодзи) в доли не входят.</p>`, true);
  }

  // 8. милые слова
  const cuteTot = new Counter(), cutePP = {};
  people.forEach(s => S.cuteBy[s].forEach((c, w) => { cuteTot.inc(w, c); (cutePP[w] = cutePP[w] || new Counter()).inc(s, c); }));
  const ct = cuteTot.total(), topCute = cuteTot.most(1)[0];
  card(`<p class="kicker">милые слова</p>${big(fmt(ct), plural(ct, ['нежность', 'нежности', 'нежностей']), true)}
<h2>${topCute ? `главное — «${esc(topCute[0])}»` : 'пока без нежностей'}</h2>
${wordList(cuteTot.most(), cutePP, 10)}
<p class="note">Все формы считаются вместе: «котик», «котёнок», «котя», «кис» → котик. Цвета — кто сколько раз сказал.</p>`);

  // 9. смех
  const lt = sum(s => P[s].laugh_msgs), ll = S.longestLaugh;
  card(`<p class="kicker">ахахах</p>${big(fmt(lt), 'раз<br>смеялись')}
${splitBar(by(s => P[s].laugh_msgs))}
${legendP(s => `${fmt(P[s].laugh_msgs)} — ${esc(nm(s))} (${Math.round(P[s].laugh_msgs / Math.max(P[s].msgs, 1) * 100)}% сообщений)`)}
<p class="note">Считаются «ахах», «хаха», «хехе», «пхах», «лол», «ору», «ржу», «haha», «xaxa», «jajaja», «lmao», «kkkk» и 😂🤣.
${ll[1] ? `Самый длинный смех: «${esc(ll[0])}» (${ll[0].length} букв) — ${esc(nm(ll[1]))}, ${fdate(Math.floor(ll[2] / DAY))}.` : ''}
Скобочек «)» — ${fmt(sum(s => P[s].smiles))}, грустных «((» — ${fmt(sum(s => P[s].sad))}.</p>`);

  // 10. вопросы
  const qt = sum(s => P[s].questions);
  card(`<p class="kicker">почемучки</p>${big(fmt(qt), plural(qt, ['вопрос', 'вопроса', 'вопросов']))}
${splitBar(by(s => P[s].questions))}
${legendP(s => `${fmt(P[s].questions)} — ${esc(nm(s))}`)}
<p class="kicker" style="margin-top:18px">самые частые вопросы</p>
${wordList(S.questionMsgs.most(8).filter(x => x[1] >= 2), null, 8)}`);

  // 11. слово года
  const totWords = new Counter(), wpp = {};
  const WV = Object.fromEntries(people.map(s => [s, wordView(S.wordsBy[s], opt.lemma)]));
  people.forEach(s => WV[s].forEach((c, w) => { totWords.inc(w, c); (wpp[w] = wpp[w] || new Counter()).inc(s, c); }));
  const topWord = totWords.most(1)[0];
  card(`<p class="kicker">слово года</p>${big(topWord ? esc(topWord[0]) : '—')}
<h2>${topWord ? fmt(topWord[1]) : 0} раз за год</h2>
${wordList(totWords.most(opt.top), wpp, opt.top)}
<p class="note">${opt.lemma ? 'Словоформы объединены («котик», «котика» → котик). ' : ''}Без предлогов, местоимений, «ну/вот/типа» и прочих служебных слов.${opt.ignore.length ? ' Дополнительно скрыты: ' + opt.ignore.slice(0, 20).map(esc).join(', ') + '.' : ''}</p>`);

  // 12. словарь
  const common = S.common.most(10);
  let sigHtml = '';
  if (two) {
    sigHtml = '<p class="kicker" style="margin-top:22px">характерные слова каждого (Log-Odds)</p><div class="cols">' + people.map(s => {
      const items = characteristic(S, s, opt.lemma, 8).map(([w, z, c]) => `<b>${esc(w)}</b> ${c}`).join(', ') || '—';
      return `<div><p class="ph">${sw(s)}${esc(nm(s))}</p><p style="margin:0;font-size:15px;line-height:1.6">${items}</p></div>`;
    }).join('') + '</div>';
  }
  card(`<p class="kicker">словарь</p>
<h2>${common.length ? `общее слово — «${esc(common[0][0])}»` : 'топ слов каждого'}</h2>
${personLists(WV, 8)}
${common.length ? '<p class="kicker" style="margin-top:22px">общеупотребляемое — что часто говорят оба</p>' + wordList(common, wpp, 8) : ''}
${sigHtml}`);

  // 13. паразиты
  const ft = sum(s => P[s].fillers), champ = maxBy(s => P[s].fillers / Math.max(P[s].words, 1));
  card(`<p class="kicker">слова-паразиты</p>${big(fmt(ft), plural(ft, ['паразит', 'паразита', 'паразитов']), true)}
<h2>чаще всех — ${esc(nm(champ))}: ${f1(P[champ].fillers / Math.max(P[champ].words, 1) * 100)} на 100 слов</h2>
${personLists(S.fillerBy, 8)}
<p class="note">Список паразитов можно поменять в настройках («Ещё настройки»).</p>`);

  // 14. фразочки
  const repCols = people.map(s => {
    const lis = S.repeatMsgs[s].most(7).filter(x => x[1] >= 2).map(([w, c]) => `<li><span class="w">«${esc(w)}»</span><span class="c">${c}</span></li>`).join('');
    return `<div><p class="ph">${sw(s)}${esc(nm(s))}</p><ol class="wl">${lis || '<li>—</li>'}</ol></div>`;
  }).join('');
  card(`<p class="kicker">фразочки</p>
<h2>${S.phrases.length ? `«${esc(S.phrases[0][0])}» — ${fmt(S.phrases[0][1])} раз` : 'фразочки'}</h2>
${wordList(S.phrases, S.phraseBy, opt.top)}
<p class="kicker" style="margin-top:22px">любимые сообщения целиком</p>
<div class="cols">${repCols}</div>`);

  // 15. эмодзи
  const eTot = sum(s => P[s].emoji);
  const eCols = people.map(s => `<div><p class="ph">${sw(s)}${esc(nm(s))} · ${fmt(P[s].emoji)}</p><div class="emo">${S.emojiBy[s].most(10).map(([e, c]) => `<span data-tip="${esc(e)} × ${c}">${esc(e)}</span>`).join('')}</div></div>`).join('');
  const stCols = people.filter(s => S.stickerBy[s].size).map(s => `<div><p class="ph">${sw(s)}стикеры ${esc(nm(s))} · ${fmt(P[s].media_sticker)}</p><div class="emo">${S.stickerBy[s].most(8).map(([e, c]) => `<span data-tip="стикер ${esc(e)} × ${c}">${esc(e)}</span>`).join('')}</div></div>`).join('');
  card(`<p class="kicker">эмодзи</p>${big(fmt(eTot), 'эмодзи', true)}
<div class="cols">${eCols}</div>
${stCols ? `<p class="kicker" style="margin-top:20px">любимые стикеры (по эмодзи стикера)</p><div class="cols">${stCols}</div>` : ''}`);

  // 16. медиа
  const mt = key => sum(s => P[s][key]);
  const voiceDur = mt('dur_voice_message'), circDur = mt('dur_video_message');
  let tiles = [
    [mt('media_photo'), 'фото', byTxt('media_photo'), true],
    [mt('media_video_file'), 'видео', byTxt('media_video_file')],
    [mt('media_voice_message'), 'голосовых', `${fmtDur(voiceDur)} · ` + byTxt('media_voice_message'), true],
    [mt('media_video_message'), 'кружочков', `${fmtDur(circDur)} · ` + byTxt('media_video_message'), true],
    [mt('media_sticker'), 'стикеров', byTxt('media_sticker'), true],
    [mt('media_animation'), 'гифок', byTxt('media_animation')],
    [mt('links'), 'ссылок', byTxt('links')],
    [S.totalFwd, 'репостов', byTxt('fwd') + ' · не входят в статистику', true],
    [mt('media_audio_file'), 'музыки', byTxt('media_audio_file')],
    [mt('media_file'), 'файлов', byTxt('media_file')],
    [mt('media_location'), 'геопозиций', byTxt('media_location')],
  ].filter(t => t[0] || t[3]).map(t => tile(fmt(t[0]), t[1], t[2]));
  if (S.calls.count) tiles.push(tile(fmt(S.calls.count), 'звонков', `${fmtDur(S.calls.dur)} разговоров · пропущено ${S.calls.missed}`));
  card(`<p class="kicker">кроме слов</p><h2>фоточки, кружочки и голосовые</h2><div class="tiles">${tiles.join('')}</div>`, true);

  // 17. грамотность
  const G = S.grammar, gl = leaderOf(by(s => G[s].score)), lowG = people.some(s => G[s].lowData);
  card(`<p class="kicker">кто грамотнее · эвристика</p>
<h2>${lowG ? 'мало текста для честного сравнения' : two && gl.sid ? 'аккуратнее пишет ' + esc(nm(gl.sid)) : two && gl.tie ? 'ничья' : 'аккуратность'}</h2>
<div class="score">${people.map(s => `<div><div class="who">${sw(s)}${esc(nm(s))}</div><div class="sn">${G[s].score}</div><div class="meta">из 100</div></div>`).join('')}</div>
${vsTable([
    ['ошибок на 1000 слов', by(s => G[s].err_per1000), f1, false],
    ...gramCats(G, people).map(c => [`— ${c}`, by(s => G[s].cat_per1000[c] || 0), f1, null]),
    ...gramLangs(G, people).map(l => [`ошибок на 1000 слов ${LANG_IN[l]}`, by(s => gramLangVal(G, s, l)), f1, false]),
    ['запятая перед «что/если/но…»', by(s => G[s].comma == null ? null : G[s].comma * 100), pct, true],
  ])}
<p class="kicker" style="margin-top:18px">стиль (не ошибки)</p>
${vsTable([
    ['сленг и сокращения на 1000 слов', by(s => G[s].slang_per1000), f1, null],
    ['начинает с большой буквы', by(s => G[s].cap == null ? null : G[s].cap * 100), pct, null],
    ['пишет «ё»', by(s => G[s].yo), fmt, null],
  ])}
<p class="note">Это эвристика, а не диктант: ищет частые ошибки по словарю («извени», «вообщем», «незнаю»), «что то» без дефиса
и «ты хочеш» без ь, а на других языках — частые ошибки вроде «definately», «vieleicht», «propio», «raxmat» и «xozir» вместо «rahmat» и «hozir».
Каждое слово проверяется словарём своего языка; узбекская кириллица не проверяется русскими правилами. Индекс = 65% ошибки на 1000 слов + 35% запятые. Сленг, строчные буквы и «щас» — это стиль, за них баллы не снимаются.${lowG ? ' Меньше 300 слов у кого-то — сравнение ненадёжно.' : ''}</p>`);

  // 18. милота
  const cuteL = leaderOf(by(s => P[s].cute_score)), cuteLead = cuteL.sid || people[0];
  card(`<p class="kicker">кто милее</p>
<h2>${two ? (cuteL.tie ? 'нежность поровну' : 'нежнее всех — ' + esc(nm(cuteLead))) : 'милота'}</h2>
<div class="score">${people.map(s => `<div><div class="who">${sw(s)}${esc(nm(s))}</div><div class="sn">${Math.round(P[s].cute_score)}</div><div class="meta">очков милоты на 100 сообщений</div></div>`).join('')}</div>
${vsTable([
    ['милых слов', by(s => P[s].cute), fmt, true],
    ['признаний', by(s => P[s].love_msgs), fmt, true],
    ['сердечек и 😘🥰', by(s => P[s].hearts), fmt, true],
    ['скобочек )', by(s => P[s].smiles), fmt, true],
    ['«мы/наш» на 100 слов', by(s => P[s].we / Math.max(P[s].words, 1) * 100), f2, true],
  ])}
<p class="note">Очки: милое слово ×2, «люблю» ×3, сердечко ×2, «целую/обнимаю/скучаю» ×2, скобочка ×0,5 — в пересчёте на 100 сообщений, чтобы не выигрывал просто тот, кто больше пишет.</p>`);

  // 19. скорость ответа
  const rt = by(s => median(S.replyTimes[s]));
  const fast5 = by(s => S.replyTimes[s].length ? S.replyTimes[s].filter(x => x <= 300).length / S.replyTimes[s].length * 100 : null);
  const withRt = people.filter(s => rt[s] != null);
  const fastest = withRt.reduce((a, s) => (rt[s] < rt[a] ? s : a), withRt[0] || people[0]);
  const bc = S.biggestConv;
  card(`<p class="kicker">скорость ответа</p>${big(rt[fastest] != null ? fmtDur(rt[fastest]) : '—', '', true)}
<h2>быстрее всех отвечает ${esc(nm(fastest))} (медиана)</h2>
${vsTable([
    ['медиана ответа', rt, fmtDur, false],
    ['ответы быстрее 5 минут', fast5, pct, true],
    ['начинает разговор', by(s => S.convStart.g(s)), fmt, true],
  ])}
<p class="note">Разговор — сообщения без пауз дольше ${opt.gapMinutes} минут; всего ${fmt(S.convs.length)}.
${bc ? `Самая большая переписка: ${fdate(Math.floor(bc[0] / DAY))}, ${fmt(bc[3])} ${plural(bc[3], MSGS)} за ${fmtDur((bc[1] - bc[0]) / 1000)} без пауз длиннее ${opt.gapMinutes} мин.` : ''}</p>`);

  // 20. рекорды
  const [streak, srange] = S.bestStreak, [gap, g1, g2] = S.longestGap;
  let busy = S.start, busyN = -1;
  for (const [d, D] of S.byDay) { const n = D.cnt.total(); if (n > busyN) { busy = d; busyN = n; } }
  const lm = S.longestMsg, fm = S.firstMsg;
  card(`<p class="kicker">рекорды</p>
<h2>первое сообщение года: ${esc(nm(fm.sid))}, ${fdate(fm.day)} в ${hm(fm.t)}</h2>
<div class="quote" style="--c:${color[fm.sid] || 'var(--ink)'}">${esc(snippet(fm.text || `[${fm.media || 'медиа'}]`))}</div>
<div class="tiles" style="margin-top:16px">${[
    tile(streak, `${plural(streak, DAYS)} подряд на связи`, srange ? `${fdate(srange[0])} — ${fdate(srange[1])}` : ''),
    tile(fmtDur(gap / 1000), 'самая долгая тишина', g1 ? `${dm(g1)} ${hm(g1)} → ${dm(g2)} ${hm(g2)}` : ''),
    tile(fmt(busyN), 'сообщений за один день', `${fdate(busy)}, ${WEEKDAYS_FULL[dWeekday(busy)]}`),
    tile(lm ? fmt(lm[0]) : '0', 'слов в самом длинном сообщении', lm ? `${esc(nm(lm[1]))}, ${fdate(Math.floor(lm[2] / DAY))}` : ''),
    tile(fmt(sum(s => P[s].caps)), 'сообщений КАПСОМ', byTxt('caps')),
    tile(fmt(sum(s => P[s].exclaim)), 'сообщений с «!»', byTxt('exclaim')),
  ].join('')}</div>`);

  // 21. ритуалы
  const gm = sum(s => S.ritualBy[s].g('доброе утро')), gn = sum(s => S.ritualBy[s].g('спокойной ночи'));
  card(`<p class="kicker">ритуалы</p>${big(fmt(gn), 'раз<br>«спокойной ночи»', true)}
<h2>и ${fmt(gm)} раз «доброе утро»</h2>
${vsTable(Object.keys(RITUALS).map(k => [`«${k}»`, by(s => S.ritualBy[s].g(k)), fmt, true]))}`);

  // 22. финал
  card(`${big(S.daysTotal, `${plural(S.daysTotal, DAYS)}<br>вместе`)}
${splitBar(by(s => P[s].msgs))}
${legend([...people.map(s => ['', `--c:${color[s]}`, `${fmt(P[s].msgs)} ${plural(P[s].msgs, MSGS)} — ${esc(nm(s))}`]),
    ['', '--c:var(--ink)', `${fmt(love)} ${plural(love, ['признание', 'признания', 'признаний'])}`], ['', '--c:var(--ink)', `${fmt(lt)} раз смеялись`]])}
<div class="foot">${esc(opt.final)}</div>`);

  // таблицы
  const dheads = people.map(s => `<th>${esc(nm(s))}: сообщ.</th><th>${esc(nm(s))}: слов</th>`).join('');
  let drows = '';
  for (const [d, D] of S.byDay) {
    const w = D.winner;
    drows += `<tr><td>${pad(dDate(d))}.${pad(dMonth(d) + 1)}.${dYear(d)}</td><td class="l">${WEEKDAYS[dWeekday(d)]}</td><td>${D.cnt.total()}</td>` +
      people.map(s => `<td>${D.cnt.g(s)}</td><td>${D.words.g(s)}</td>`).join('') +
      `<td class="l">${D.first ? `${esc(nm(D.first))} ${hm(D.firstT)}` : 'тишина'}</td><td class="l">${w === 'tie' ? 'ничья' : w ? esc(nm(w)) : '—'}</td></tr>`;
  }
  const mrows = mkeys.map(k => `<tr><td>${MONTHS[k % 12]} ${Math.floor(k / 12)}</td><td>${S.months.get(k).cnt.total()}</td>${people.map(s => `<td>${S.months.get(k).cnt.g(s)}</td>`).join('')}</tr>`).join('');

  const n = cards.length;
  const parts = cards.map(([body, wide], i) => `<section class="card${wide ? ' wide' : ''}"><div class="hd">${QUOTE_SVG}<span class="t">${esc(title)}</span><span class="y">${yearLbl}</span><span class="n">${pad(i + 1)}/${pad(n)}</span></div>${body}</section>`).join('');
  return `<div class="wrap">
<header class="top"><h1>${esc(title)}<br>итоги ${yearLbl}</h1>
<div><p>${fmt(S.total)} сообщений с ${fdate(S.start, true)} по ${fdate(S.end, true)}. Репосты (${fmt(S.totalFwd)}) исключены из статистики.
Наведи на точки и столбики — покажутся подробности.</p>
<div class="actions"><button class="btn" onclick="squares(false)">Квадраты для Threads</button></div></div></header>
<main class="grid">${parts}</main>
<details><summary>Статистика по каждому дню (${S.byDay.size})</summary>
<div class="tbl"><table><thead><tr><th>дата</th><th>день</th><th>всего</th>${dheads}<th>первым</th><th>больше писал(а)</th></tr></thead><tbody>${drows}</tbody></table></div></details>
<details><summary>Таблица по месяцам</summary>
<div class="tbl"><table><thead><tr><th>месяц</th><th>всего</th>${people.map(s => `<th>${esc(nm(s))}</th>`).join('')}</tr></thead><tbody>${mrows}</tbody></table></div></details>
</div>`;
}

function daysCSV(S) {
  const people = S.people, nm = s => S.names[s] || s;
  const q = csvCell;
  const rows = [['дата', 'день недели', 'всего', ...people.map(s => `${nm(s)} сообщ.`), ...people.map(s => `${nm(s)} слов`), 'первым', 'время первого', 'больше писал(а)']];
  for (const [d, D] of S.byDay) {
    rows.push([isoDay(d), WEEKDAYS[dWeekday(d)], D.cnt.total(), ...people.map(s => D.cnt.g(s)), ...people.map(s => D.words.g(s)),
      D.first ? nm(D.first) : 'тишина', D.firstT ? hm(D.firstT) : '', D.winner === 'tie' ? 'ничья' : D.winner ? nm(D.winner) : '']);
  }
  return '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n');
}

