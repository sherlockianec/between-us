// ═══════════════════════════ Builder ═══════════════════════════
// Конструктор презентации: выбор, скрытие, порядок (перетаскивание), дублирование, свои заголовки,
// палитра и композиция для каждого кадра, текстовые слайды, пресеты. Сохраняется только раскладка — без переписки.

const PRESETS = {
  full: { name: 'Полные итоги', chapters: true },
  cute: { name: 'Самое милое', ids: ['cover', 'love-total', 'love-first', 'love-days', 'cute-word', 'cute-who', 'hearts', 'rituals', 'miss', 'couple-language', 'memory', 'final'] },
  fun: { name: 'Забавные факты', ids: ['cover', 'laugh', 'emoji', 'night', 'record-day', 'fillers', 'phrases', 'questions', 'stickers', 'grammar', 'conversation', 'final'] },
  dry: { name: 'Сухая статистика', ids: ['cover', 'total', 'who-more', 'words', 'scale', 'days', 'peak-hour', 'weekday', 'best-month', 'first-daily', 'reply-speed', 'streak', 'silence', 'photos', 'voice', 'calls', 'evolution', 'final'] },
  story: { name: 'История отношений', chapters: true, ids: ['cover', 'intro', 'days', 'love-first', 'streak', 'silence', 'conversation', 'timeline', 'evolution', 'changes', 'memory', 'couple-language', 'final'] },
  short: { name: 'Коротко для соцсетей', ids: ['cover', 'total', 'days', 'peak-hour', 'love-total', 'cute-word', 'laugh', 'word-of-year', 'yoy-main', 'final'] },
  years: { name: 'Этот год против прошлого', ids: ['cover', 'yoy-main', 'yoy-grid', 'yoy-words', 'yoy-who', 'yoy-people', 'total', 'evolution', 'changes', 'best-month', 'love-days', 'topics', 'final'] },
  // v2.1
  friendship: { name: 'Friendship Wrapped', chapters: true, rel: 'friendship', ids: ['cover', 'intro', 'total', 'who-more', 'hist-span', 'hist-streak', 'fr-nick', 'fr-nick-who', 'fr-nick-new', 'fr-support', 'fr-plans', 'fr-memory', 'fr-podcast', 'laugh', 'couple-language', 'nom-board', 'yoy-main', 'final'] },
  bff: { name: 'Лучшие моменты дружбы', ids: ['cover', 'hist-first', 'fr-memory', 'fr-otd', 'fr-plans', 'fr-support', 'laugh', 'memory', 'final'] },
  squad: { name: 'Squad Wrapped', chapters: true, rel: 'squad', ids: ['cover', 'intro', 'total', 'sq-size', 'sq-share', 'sq-starters', 'sq-night', 'sq-media', 'sq-replies', 'sq-reacts', 'sq-galaxy', 'sq-pairs', 'sq-laugh', 'peak-hour', 'nom-board', 'nom', 'yoy-main', 'final'] },
  awards: { name: 'Церемония номинаций', chapters: false, ids: ['cover', 'nom-board', 'nom', 'final'] },
  // многоязычная пара: кадры, которых нет в сохранённых колодах, иначе не попадут в отчёт
  polyglot: { name: 'Языки пары', chapters: false, ids: ['cover', 'total', 'lang-share', 'lang-who', 'lang-mix', 'lang-switch', 'lang-echo', 'lang-love', 'lang-love-forms', 'love-total', 'cute-word', 'lang-months', 'lang-hours', 'lang-uz-script', 'lang-apos', 'rituals', 'final'] },
  galaxy: { name: 'Галактика друзей', ids: ['cover', 'sq-size', 'sq-galaxy', 'sq-pairs', 'sq-replies', 'sq-reacts', 'final'] },
  family: { name: 'Family Wrapped', chapters: true, rel: 'family', ids: ['cover', 'intro', 'total', 'days', 'fam-roles', 'fam-care', 'fam-greet', 'fam-calls', 'fr-support', 'hist-span', 'hist-years', 'memory', 'yoy-main', 'final'] },
  universe: { name: 'Social Universe', chapters: true, ids: ['cover', 'uni-size', 'uni-top', 'uni-circle', 'uni-new', 'uni-balance', 'uni-plats', 'uni-longest', 'uni-groups', 'plat-move', 'hist-years', 'yoy-main', 'final'] },
  history: { name: 'Вся история', chapters: true, ids: ['cover', 'hist-span', 'hist-known', 'hist-first', 'hist-active', 'hist-streak', 'hist-gap', 'hist-resume', 'hist-sessions', 'hist-peak', 'hist-years', 'hist-weekday', 'plat-start', 'plat-move', 'final'] },
  platforms: { name: 'Сравнение мессенджеров', ids: ['cover', 'plat-count', 'plat-share', 'plat-start', 'plat-move', 'plat-style', 'plat-media', 'final'] },
  memories: { name: 'Воспоминания', ids: ['cover', 'hist-first', 'fr-otd', 'fr-memory', 'memory', 'hist-resume', 'final'] },
  support: { name: 'Поддержка и забота', ids: ['cover', 'fr-support', 'fam-care', 'fr-advice', 'fam-greet', 'final'] },
  humor: { name: 'Юмор', ids: ['cover', 'laugh', 'sq-laugh', 'emoji', 'stickers', 'phrases', 'fr-nick', 'final'] },
  podcast: { name: 'Голосовые и подкаст', ids: ['cover', 'fr-podcast', 'voice', 'plat-media', 'final'] },
  rhythm2: { name: 'Ритм общения', ids: ['cover', 'days', 'peak-hour', 'weekday', 'hist-weekday', 'hist-sessions', 'reply-speed', 'hist-gap', 'final'] },
  threads: { name: 'Карусель для Threads', ids: ['cover', 'total', 'hist-span', 'plat-move', 'fr-nick', 'sq-galaxy', 'uni-size', 'nom-board', 'final'] },
  archive: { name: 'Цифровой архив', chapters: true, ids: ['cover', 'intro', 'hist-span', 'hist-first', 'hist-years', 'plat-start', 'plat-share', 'evolution', 'timeline', 'final'] },
  people: { name: 'Люди года', ids: ['cover', 'uni-top', 'uni-new', 'uni-circle', 'sq-share', 'nom-board', 'final'] },
};

function presetItems(M, name) {
  const P = PRESETS[name] || PRESETS.full;
  const all = availableItems(M, !!P.chapters);
  let items;
  if (!P.ids) items = all;
  else {
    const set = new Set(P.ids);
    items = all.filter(it => set.has(it.id) || (P.chapters && it.id === 'chapter'));
    if (P.chapters) items = items.filter((it, i) => it.id !== 'chapter' || (items[i + 1] && items[i + 1].id !== 'chapter' && items[i + 1].id !== 'final')); // без пустых глав
  }
  let nomN = 0; // в длинных пресетах — первые 8 номинаций, остальные скрыты (включаются в конструкторе)
  return items.map(it => ({ ...it, hidden: it.id === 'nom' && name !== 'awards' && ++nomN > 8, uid: it.key + ':' + Math.random().toString(36).slice(2, 7) }));
}

// Восстанавливает сохранённую раскладку на текущих данных: недоступные кадры убираются.
function reconcileDeck(M, saved) {
  if (!saved || !Array.isArray(saved.items)) return null;
  const items = saved.items.filter(it => it && typeof it.id === 'string' && itemValid(M, it))
    .map(it => ({ id: it.id, arg: it.arg, key: it.key, uid: it.uid || it.key + ':' + Math.random().toString(36).slice(2, 7), hidden: !!it.hidden, title: it.title ? String(it.title).slice(0, 80) : '', pal: it.pal || '', comp: it.comp || '', text: it.text ? String(it.text).slice(0, 300) : '', kicker: it.kicker ? String(it.kicker).slice(0, 60) : '' }));
  return items.length ? items : null;
}

// Готовые слайды текущей колоды: [{key, title, html, it}].
function deckSlides(M, deck, fmtOverride) {
  const vis = deck.items.filter(it => !it.hidden);
  const pals = assignPalettes(vis.map(it => ({ pal: it.pal, prefer: (frameDef(it) || {}).prefer })), deck.mode);
  const fmtK = fmtOverride || deck.fmt;
  return vis.map((it, i) => ({ key: it.key, it, title: frameTitle(M, it), html: renderFrame(M, it, { fmt: fmtK, pal: pals[i], comp: it.comp || deck.comp, i, n: vis.length }) }));
}

const Builder = {
  sel: 0,
  render(host) {
    const M = state.M, deck = state.deck;
    const palOpts = (v, empty) => `${empty ? `<option value="">${empty}</option>` : ''}${Object.entries(PALETTES).map(([k, p]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="custom"${v === 'custom' ? ' selected' : ''}>Своя</option>`;
    const compOpts = (v, empty) => `${empty ? `<option value="">${empty}</option>` : ''}${Object.entries(COMPOSITIONS).map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')}`;
    const visN = deck.items.filter(x => !x.hidden).length;
    host.innerHTML = `<div class="bl">
<div class="bl-side">
  <div class="bl-tools">
    <label>Пресет <select id="bPreset">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('')}</select></label>
    <button class="btn ghost sm" id="bApply">Применить</button>
    <button class="btn ghost sm" id="bText">+ Текстовый слайд</button>
    <button class="btn ghost sm" id="bAll">Показать все</button>
    <button class="btn ghost sm" id="bReset">Сбросить</button>
  </div>
  <p class="hint">${visN} из ${deck.items.length} кадров в презентации. Перетаскивайте строки или используйте ↑↓. Изменения сохраняются автоматически.</p>
  <ol class="bl-list" id="bList">${deck.items.map((it, i) => `<li draggable="true" data-i="${i}" class="${it.hidden ? 'off' : ''}${i === this.sel ? ' sel' : ''}${it.id === 'chapter' ? ' chap' : ''}${state.overflow && state.overflow.has(it.uid) ? ' warn' : ''}">
    <span class="grip" aria-hidden="true">⋮⋮</span>
    <input type="checkbox" data-a="vis" ${it.hidden ? '' : 'checked'} aria-label="Показывать кадр">
    <input class="ttl" data-a="title" value="${esc(it.title || '')}" placeholder="${esc(frameTitle(M, { ...it, title: '' }))}" aria-label="Заголовок кадра">
    <span class="acts"><button data-a="up" aria-label="Выше">↑</button><button data-a="down" aria-label="Ниже">↓</button><button data-a="dup" title="Дублировать">⧉</button>${it.dup || it.id === 'text' ? '<button data-a="del" title="Удалить">✕</button>' : ''}</span></li>`).join('')}</ol>
</div>
<div class="bl-main">
  <div class="bl-glob">
    <label>Формат <select id="bFmt">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}"${k === deck.fmt ? ' selected' : ''}>${f.name}</option>`).join('')}</select></label>
    <label>Оформление <select id="bMode">${Object.entries(MODES).map(([k, m]) => `<option value="${k}"${k === deck.mode ? ' selected' : ''}>${m.name}</option>`).join('')}</select></label>
    <label>Композиция <select id="bComp">${compOpts(deck.comp)}</select></label>
  </div>
  <div class="bl-prev"><div class="bl-host" id="bHost"></div></div>
  <div class="bl-item" id="bItem"></div>
  <div class="bl-glob">
    <button class="btn" id="bPlay">▶ Смотреть с этого кадра</button>
    <button class="btn ghost" id="bCheck">Проверить переполнение</button>
    <span id="bCheckRes" class="hint"></span>
  </div>
</div></div>`;
    this.host = host; this.bind(); this.preview();
  },
  preview() {
    const M = state.M, deck = state.deck, it = deck.items[this.sel];
    const box = this.host.querySelector('#bItem'), ph = this.host.querySelector('#bHost');
    if (!it) { ph.innerHTML = ''; box.innerHTML = ''; return; }
    const slides = deckSlides(M, { ...deck, items: deck.items.map(x => (x === it ? { ...x, hidden: false } : x)) });
    const s = slides.find(x => x.it === it) || slides.find(x => x.it.uid === it.uid);
    const wrap = this.host.querySelector('.bl-prev');
    mountFrame(ph, s.html, Math.min(wrap.clientWidth - 8, 520), 560);
    const palOpts = (v) => `<option value="">Авто (по режиму)</option>${Object.entries(PALETTES).map(([k, p]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="custom"${v === 'custom' ? ' selected' : ''}>Своя</option>`;
    box.innerHTML = `<label>Палитра кадра <select data-b="pal">${palOpts(it.pal)}</select></label>
<label>Композиция <select data-b="comp"><option value="">Как у всех</option>${Object.entries(COMPOSITIONS).map(([k, n]) => `<option value="${k}"${k === it.comp ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
${it.id === 'text' ? `<label class="wide">Надзаголовок <input data-b="kicker" value="${esc(it.kicker || '')}" maxlength="60"></label><label class="wide">Текст слайда <textarea data-b="text" maxlength="300">${esc(it.text || '')}</textarea></label>` : ''}
<button class="btn ghost sm" data-b="png">PNG этого кадра</button>`;
  },
  save() { saveSettings(); },
  bind() {
    const h = this.host, deck = state.deck, list = h.querySelector('#bList');
    const rerender = () => { this.render(this.host); this.save(); };
    list.addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return;
      const i = +li.dataset.i, a = e.target.dataset.a;
      if (a === 'up' && i > 0) { [deck.items[i - 1], deck.items[i]] = [deck.items[i], deck.items[i - 1]]; this.sel = i - 1; rerender(); }
      else if (a === 'down' && i < deck.items.length - 1) { [deck.items[i + 1], deck.items[i]] = [deck.items[i], deck.items[i + 1]]; this.sel = i + 1; rerender(); }
      else if (a === 'dup') { deck.items.splice(i + 1, 0, { ...deck.items[i], uid: deck.items[i].key + ':' + Math.random().toString(36).slice(2, 7), dup: true }); this.sel = i + 1; rerender(); }
      else if (a === 'del') { deck.items.splice(i, 1); this.sel = Math.max(0, i - 1); rerender(); }
      else if (!a && e.target.tagName !== 'INPUT') { this.sel = i; list.querySelectorAll('li').forEach(x => x.classList.toggle('sel', +x.dataset.i === i)); this.preview(); }
    });
    list.addEventListener('change', e => {
      const li = e.target.closest('li'); const i = +li.dataset.i;
      if (e.target.dataset.a === 'vis') { deck.items[i].hidden = !e.target.checked; li.classList.toggle('off', deck.items[i].hidden); this.save(); }
    });
    list.addEventListener('input', e => {
      if (e.target.dataset.a !== 'title') return;
      const i = +e.target.closest('li').dataset.i; deck.items[i].title = e.target.value.slice(0, 80); this.save();
      if (i === this.sel) this.preview();
    });
    list.addEventListener('focusin', e => { const li = e.target.closest('li'); if (li && +li.dataset.i !== this.sel) { this.sel = +li.dataset.i; list.querySelectorAll('li').forEach(x => x.classList.toggle('sel', x === li)); this.preview(); } });
    // перетаскивание
    let from = null;
    list.addEventListener('dragstart', e => { from = +e.target.closest('li').dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); });
    list.addEventListener('dragover', e => { e.preventDefault(); const li = e.target.closest('li'); list.querySelectorAll('.over').forEach(x => x.classList.remove('over')); if (li) li.classList.add('over'); });
    list.addEventListener('drop', e => {
      e.preventDefault(); const li = e.target.closest('li'); if (!li || from == null) return;
      const to = +li.dataset.i, [x] = deck.items.splice(from, 1); deck.items.splice(to, 0, x); this.sel = to; from = null; rerender();
    });
    h.querySelector('#bApply').onclick = () => { if (confirm('Заменить текущую раскладку пресетом? Ваши заголовки и порядок будут сброшены.')) { deck.items = presetItems(state.M, h.querySelector('#bPreset').value); this.sel = 0; rerender(); } };
    h.querySelector('#bText').onclick = () => { deck.items.splice(this.sel + 1, 0, { id: 'text', key: 'text', uid: 'text:' + Math.random().toString(36).slice(2, 7), text: 'Ваш текст', kicker: '' }); this.sel += 1; rerender(); };
    h.querySelector('#bAll').onclick = () => { deck.items.forEach(x => { x.hidden = false; }); rerender(); };
    h.querySelector('#bReset').onclick = () => { if (confirm('Сбросить конструктор к полным итогам?')) { deck.items = presetItems(state.M, 'full'); deck.fmt = '916'; deck.mode = 'multicolor'; deck.comp = 'auto'; this.sel = 0; rerender(); } };
    h.querySelector('#bFmt').onchange = e => { deck.fmt = e.target.value; this.save(); this.preview(); };
    h.querySelector('#bMode').onchange = e => { deck.mode = e.target.value; this.save(); this.preview(); };
    h.querySelector('#bComp').onchange = e => { deck.comp = e.target.value; this.save(); this.preview(); };
    h.querySelector('#bPlay').onclick = () => { const vis = deck.items.filter(x => !x.hidden); openPresentation(Math.max(0, vis.indexOf(deck.items[this.sel]))); };
    h.querySelector('#bCheck').onclick = () => {
      const slides = deckSlides(state.M, deck), res = checkOverflow(slides);
      state.overflow = new Set(res.map(r => slides[r.i].it.uid));
      this.render(this.host);
      this.host.querySelector('#bCheckRes').textContent = res.length ? `Не помещается: ${res.map(r => `${r.i + 1}. ${r.title}`).join('; ')}. Попробуйте другой формат или композицию.` : 'Всё помещается ✓';
    };
    const item = h.querySelector('#bItem');
    item.addEventListener('change', e => { const it = deck.items[this.sel], k = e.target.dataset.b; if (k === 'pal' || k === 'comp') { it[k] = e.target.value; this.save(); this.preview(); } });
    item.addEventListener('input', e => { const it = deck.items[this.sel], k = e.target.dataset.b; if (k === 'text' || k === 'kicker') { it[k] = e.target.value; this.save(); clearTimeout(this.t); this.t = setTimeout(() => this.preview(), 250); } });
    item.addEventListener('click', async e => {
      if (e.target.dataset.b !== 'png') return;
      const it = deck.items[this.sel], s = deckSlides(state.M, { ...deck, items: [{ ...it, hidden: false }] })[0];
      await runBusy('Рисую картинку…', () => exportImages([s], FORMATS[deck.fmt].sizes[0]));
    });
  },
};
