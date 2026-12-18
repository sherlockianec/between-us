// Многоязычный анализ: английский, немецкий, итальянский, узбекский (латиница и кириллица) и др.
// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./load.js')('21');

let id = 0;
const msg = (from, text, date = '2026-03-01T12:00:00') => ({ id: ++id, type: 'message', date, from, from_id: 'user' + from, text });
async function run(messages, opt = {}) {
  const { msgs, names } = await L.parseMessages({ name: 'Тест', type: 'personal_chat', id: 1, messages }, { dayStart: 5, ...opt });
  const R = await L.analyze(msgs, names, { period: 'all', ...opt });
  // доступ по имени отправителя: R.pp.A, R.cuteBy.B …
  const by = o => new Proxy(o, { get: (t, k) => (k in t ? t[k] : t[R.people.find(s => R.names[s] === k)]) });
  for (const k of ['pp', 'cuteBy', 'ritualBy', 'topicBy', 'emoBy', 'grammar']) R[k] = by(R[k]);
  return R;
}

test('слова с диакритикой и узбекскими буквами не разрываются', () => {
  assert.deepEqual([...L.tokens('Schöne Grüße, süße Maus')], ['schöne', 'grüße', 'süße', 'maus']);
  assert.deepEqual([...L.tokens('Perché è così? Città')], ['perché', 'è', 'così', 'città']);
  assert.deepEqual([...L.tokens('Oʻzbekiston, o‘g‘lim, o`g`il')], ["o'zbekiston", "o'g'lim", "o'g'il"]);
  assert.deepEqual([...L.tokens('Ўзбекистон қалайсан ғалаба ҳа')], ['ўзбекистон', 'қалайсан', 'ғалаба', 'ҳа']);
  assert.deepEqual([...L.tokens("I don't know")], ['i', "don't", 'know']);
});

test('признания на разных языках', () => {
  const cases = {
    // de
    'Ich liebe dich': 'love', 'hab dich so lieb ❤️': 'love', 'HDL': 'love', 'ich liebe dich nicht mehr': 'negated',
    'ich bin in dich verliebt': 'love', 'Ich liebe Pizza': null,
    // it
    'ti amo': 'love', "T'amo tanto": 'love', 'ti voglio tanto bene': 'love', 'tvb': 'love', 'non ti amo': 'negated',
    'ti amo?': 'ambiguous', 'amo la pizza': null,
    // uz (латиница)
    'Men seni sevaman': 'love', 'seni juda yaxshi koʻraman': 'love', 'sizni sevaman': 'love', 'men ham sevaman': 'love',
    'seni sevmayman': 'negated', 'pitsani sevaman': null, 'seni koʻraman': null,
    // uz (кириллица)
    'Мен сени севаман': 'love', 'сени жуда яхши кўраман': 'love', 'мен ҳам севаман': 'love', 'сени севмайман': 'negated',
    // en (как было) + новое
    'i love you': 'love', "i'm so in love with you": 'love', "i don't love you": 'negated', 'I love pizza': null,
    // es / fr / tr
    'te quiero mucho': 'love', 'no te quiero': 'negated', "je t'aime": 'love', "je ne t'aime pas": 'negated',
    'seni seviyorum': 'love', 'seni sevmiyorum': 'negated',
    // русский не сломался
    'я тебя люблю': 'love', 'Люблю пиццу': 'other',
  };
  for (const [t, k] of Object.entries(cases)) assert.equal(L.classifyLove(t).kind, k, t);
});

test('смешанный чат: признания на всех языках суммируются', async () => {
  const lines = [['A', 'люблю тебя'], ['B', 'i love you'], ['A', 'Ich liebe dich'], ['B', 'ti amo'], ['A', 'seni sevaman'],
    ['B', 'сени севаман'], ['A', 'я тебя люблю'], ['B', 'love you too']];
  const R = await run(lines.map(([f, t], i) => msg(f, t, `2026-03-01T12:0${i}:00`)));
  assert.equal(R.pp.A.love_msgs + R.pp.B.love_msgs, lines.length);
});

test('смех, ритуалы, эмоции и темы на других языках', async () => {
  const R = await run([
    msg('A', 'hahaha', '2026-03-01T08:00:00'), msg('B', 'xaxaxa', '2026-03-01T08:01:00'), msg('A', 'ahahah', '2026-03-01T08:02:00'),
    msg('A', 'Guten Morgen!', '2026-03-01T08:03:00'), msg('B', 'xayrli tong', '2026-03-01T08:04:00'), msg('A', 'buongiorno', '2026-03-01T08:05:00'),
    msg('B', 'rahmat', '2026-03-01T09:00:00'), msg('A', 'grazie mille', '2026-03-01T09:01:00'), msg('B', 'danke', '2026-03-01T09:02:00'),
    msg('A', 'mi manchi', '2026-03-01T22:00:00'), msg('B', "sog'indim", '2026-03-01T22:01:00'),
    msg('A', 'gute Nacht', '2026-03-01T23:00:00'), msg('B', 'хайрли тун', '2026-03-01T23:01:00'),
    msg('A', 'bin so müde von der Arbeit', '2026-03-02T19:00:00'), msg('B', 'ishda charchadim', '2026-03-02T19:01:00'),
  ]);
  assert.equal(R.pp.A.laugh_msgs + R.pp.B.laugh_msgs, 3, 'смех');
  const rit = k => R.ritualBy.A.g(k) + R.ritualBy.B.g(k);
  assert.equal(rit('доброе утро'), 3);
  assert.equal(rit('спасибо'), 3);
  assert.equal(rit('скучаю'), 2);
  assert.equal(rit('спокойной ночи'), 2);
  assert.ok(R.topicBy.A.g('Работа') >= 1 && R.topicBy.B.g('Работа') >= 1, 'тема «Работа» на de и uz');
  assert.ok(R.emoBy.A.g('благодарность') + R.emoBy.B.g('благодарность') >= 3);
});

test('служебные слова других языков не попадают в топ слов', async () => {
  const R = await run([
    msg('A', 'und dann haben wir pizza gegessen und das war so gut', '2026-03-01T12:00:00'),
    msg('B', 'che bello e poi abbiamo mangiato la pizza', '2026-03-01T12:01:00'),
    msg('A', 'men va sen bilan pizza yedik', '2026-03-01T12:02:00'),
    msg('B', 'and then we ate the pizza', '2026-03-01T12:03:00'),
  ]);
  const top = R.totalWords.most(3).map(x => x[0]);
  assert.equal(top[0], 'pizza');
  for (const w of ['und', 'che', 'va', 'and', 'the', 'bilan']) assert.ok(!R.totalWords.has(w), w);
});

test('ласковые слова и обращения на разных языках', async () => {
  const R = await run([msg('A', 'Schatz, wo bist du?'), msg('B', 'amore mio'), msg('A', 'jonim'), msg('B', 'азизим'), msg('A', 'babe')]);
  const cute = new Set([...R.cuteBy.A.keys(), ...R.cuteBy.B.keys()]);
  for (const k of ['schatz', 'amore', 'jonim', 'azizim', 'детка']) assert.ok(cute.has(k), k);
});

test('грамотность: каждое слово проверяется словарём своего языка', async () => {
  const t = i => `2026-03-01T12:${String(i).padStart(2, '0')}:00`;
  const en = Array.from({ length: 40 }, (_, i) => msg('A', 'this is a long english sentence with many words', t(i)));
  const R = await run([...en,
    msg('A', 'незнаю', '2026-03-01T13:00:00'),
    msg('A', 'i definately recieve it, idk', '2026-03-01T13:01:00'),
    msg('A', 'you should of told me', '2026-03-01T13:02:00'),
    msg('B', 'raxmat, xozir kelaman', '2026-03-01T13:03:00'),
    msg('B', 'салом, хозир келаман', '2026-03-01T13:04:00'),
    msg('B', 'ҳа, қизим, хозир келаман', '2026-03-01T13:05:00'),
    msg('B', 'бугун уйда ўтирибман, ишлар кўп', '2026-03-01T13:06:00'),
    msg('B', 'vieleicht morgen, ich weis nicht', '2026-03-01T13:07:00'),
  ]);
  const A = R.grammar.A, B = R.grammar.B;
  assert.equal(A.langWords.g('ru'), 1);
  assert.ok(A.langWords.g('en') >= 360, 'английские слова проверены и входят в знаменатель');
  assert.equal(A.errors, 4, 'незнаю + definately + recieve + should of');
  assert.ok(A.slang >= 1, 'idk — сленг, не ошибка');
  assert.equal(A.byLang.en.errors, 3);
  assert.deepEqual([...B.examples.keys()].sort(), ['vieleicht', 'weis', 'xozir', 'raxmat', 'хозир'].sort(),
    'х вместо ҳ — ошибка, только когда узбекская раскладка под рукой');
  assert.equal(B.langWords.g('ru'), 0, 'узбекская кириллица не проверяется русскими правилами');
  assert.ok(B.cat_per1000['другие языки'] > 0);
  assert.ok(!('другие языки' in R.grammar.A.cat_per1000) || A.cats.g('другие языки') > 0);
});

test('чувствительные слова на других языках скрывают цитаты', () => {
  for (const t of ['my password is kitty', 'meine Adresse ist', 'il mio indirizzo', 'manzilim shu', 'паролим', 'mening parolim']) {
    assert.ok(L.SENSITIVE_RE.test(t), t);
  }
  assert.ok(!L.SENSITIVE_RE.test('ti amo tanto'));
});

test('признания с ошибками и в разговорном написании', () => {
  const love = [
    // узбекский: апостроф, o'/u/ö, x/h, sh/w/ş, пропущенные гласные, растянутые буквы, русская раскладка, реформа 2026
    "seni yaxshi ko'raman", 'seni yaxshi koraman', 'seni yaxshi kuraman', 'seni yaxşi köraman', 'seni yahshi koraman',
    'seni yaxwi koraman', 'sni svaman', 'seni sevamaaan', 'sevaman seni', 'menam sevaman', 'sani yaxshi koraman', 'seni yaxshikoraman',
    'сени яхши кураман', 'сени яхши кораман', 'яхши кўраман', 'senga oshiqman',
    // русский: разговорное и латиницей
    'я тя лю', 'лублю тибя', 'лав ю', 'люблююю тебя', 'ya tebya lyublyu', 'lublu tebya',
    // en, de, it, es, fr, tr
    'i luv u', 'i wuv u', 'iloveyou', 'i <3 u', 'ich lieb dir', 'i lieb di', 'hdgggdl', 'tiamo', 'ti voglio bn', 'tvttb',
    'te kiero', 'tqmm', 'je taime', "j't'aime", 'je te kiffe', 'seviyom', 'seni seviyorm', 'svyrm',
    // казахский, киргизский, таджикский
    'сені сүйемін', 'жаксы коремин сени', 'сени сүйөм', 'туро дӯст медорам',
    // сокращения — только целым сообщением
    '143', 'ly',
  ];
  for (const t of love) assert.equal(L.classifyLove(t).kind, 'love', t);
  const not = {
    'seni sevmiman': 'negated', 'seni yomon koraman': 'negated', "je t'aime pas": 'negated', 'ne lyublyu tebya': 'negated',
    'meni sevasanmi?': null, 'men pitsani yaxshi koraman': null, "ko'raman": null, 'ta': null, 'ss': null, 'у меня 143 рубля': null,
  };
  for (const [t, k] of Object.entries(not)) assert.equal(L.classifyLove(t).kind, k, t);
});

test('признание помнит язык и форму', () => {
  const r = L.classifyLove('Seni juda sevaman! I love you. Ti amo');
  assert.deepEqual({ ...r.langs }, { uz: 1, en: 1, it: 1 });
  assert.deepEqual([...r.forms.map(x => x.join(':')).sort()], ['en:i love you', 'it:ti amo', 'uz:seni juda sevaman']);
  assert.deepEqual({ ...L.classifyLove('Я тебя люблю').langs }, { ru: 1 });
});

test('узбекские ласковые слова: все написания и окончания', async () => {
  const pets = {
    jonim: ['jonim', 'jonginam', 'жоним', 'jonimsan'], asalim: ['asalginam', 'asaljonim', 'асалим'], "bag'rim": ['bagrim', 'bağrim'],
    farishtam: ['farishtam', 'farishtajonim'], "sog'inchim": ['soginchim'], qalbim: ['kalbim'], hayotim: ['xayotim', 'ҳаётим', 'хаётим', 'hayotginam'],
    "pariro'yim": ['pariroyim'], "munchog'im": ['munchogim'], xonzodam: ['honzodam'], "g'uncham": ['guncham'], quyoshim: ['kuyoshim'],
    malagim: ['malagim'], yosumanim: ['yosumanim'], pariruhsoram: ['pariruhsoram'], tilsimim: ['tilsimim'], parivash: ['parivash'],
  };
  for (const [label, forms] of Object.entries(pets)) for (const f of forms) assert.equal(L.cuteOf(L.norm(f)), label, f);
  // обычные слова и имена без притяжательного окончания — не ласка
  for (const w of ['jon', 'olam', 'aziza', 'durdona', 'tilla', 'dildora', 'baxtimga', 'umrimda', 'gul', 'nur']) assert.equal(L.cuteOf(w), null, w);
  // фразы из нескольких слов считаются один раз, слова внутри — не повторно
  const R = await run([msg('A', "hayotim bog'ining sarvi ravoni"), msg('A', 'gullar malikasi'), msg('B', 'olamim chirogi'), msg('B', 'гуллар маликаси'),
    msg('A', 'nafis niholim'), msg('B', 'oromim bekasi ❤️'), msg('A', 'mon cœur'), msg('B', 'my love')]);
  assert.deepEqual(Object.fromEntries(R.cuteBy.A), { "hayotim bog'ining sarvi ravoni": 1, 'gullar malikasi': 1, 'nafis niholim': 1, 'mon cœur': 1 });
  assert.deepEqual(Object.fromEntries(R.cuteBy.B), { "olamim chirog'i": 1, 'gullar malikasi': 1, 'oromim bekasi': 1, 'my love': 1 });
});

test('ритуалы в разговорном написании', async () => {
  const R = await run([msg('A', 'xayirli tong'), msg('A', 'sogindim'), msg('A', 'sog‘invopman'), msg('B', 'gud mrng'), msg('B', 'спок ночи'),
    msg('B', 'spasibo'), msg('A', 'uzur'), msg('A', 'thnx'), msg('B', 'mwah'), msg('B', 'quchoqlayman')]);
  const a = R.ritualBy.A, b = R.ritualBy.B;
  assert.equal(a.get('доброе утро'), 1); assert.equal(a.get('скучаю'), 2); assert.equal(a.get('прости'), 1); assert.equal(a.get('спасибо'), 1);
  assert.equal(b.get('доброе утро'), 1); assert.equal(b.get('спокойной ночи'), 1); assert.equal(b.get('спасибо'), 1);
  assert.equal(b.get('целую'), 1); assert.equal(b.get('обнимаю'), 1);
});

test('определение языка сообщения', () => {
  const cases = {
    'Привет, как дела?': 'ru', 'Salom, qalaysan?': 'uz-latn', 'yoq men uydaman': 'uz-latn', 'Салом, қалайсан?': 'uz-cyrl', 'салом калайсан': 'uz-cyrl',
    'How are you?': 'en', 'Wie geht es dir?': 'de', 'Come stai?': 'it', '¿Dónde estás?': 'es', 'Je ne sais pas': 'fr', 'Tudo bem?': 'pt',
    'Nasılsın?': 'tr', 'Сен қайдасың?': 'kk', 'privet kak dela': 'ru-latn', 'ok': 'und', 'ахахах': 'und', '😂😂': 'und',
  };
  for (const [t, l] of Object.entries(cases)) assert.equal(L.detectLang(L.tokens(t).map(L.squeeze)).lang, l, t);
  assert.deepEqual([...L.detectLang(L.tokens('jonim, i love you')).langs].sort(), ['en', 'uz-latn']);
  assert.deepEqual([...L.detectLang(L.tokens('Ich liebe dich, jonim')).langs].sort(), ['de', 'uz-latn']);
  // как написан узбекский oʻ
  assert.equal(L.aposStyle('Bugun kino koʻramizmi?', []), 'ʻ');
  assert.equal(L.aposStyle("yo'q", []), "'");
  assert.equal(L.aposStyle('yoq men uydaman', ['yoq', 'men', 'uydaman']), 'none');
});

test('языки переписки: доли, переключения, эхо, язык признаний; в русской переписке главы нет', async () => {
  const L25 = require('./load.js')('25');
  const ms = [];
  const day = d => `2026-03-${String(d).padStart(2, '0')}T12:00:00`;
  for (let d = 1; d <= 28; d++) {
    ms.push(msg('A', 'Salom jonim, qalaysan? bugun ishda charchadim', day(d)), msg('B', 'Mir geht es gut, ich bin zu Hause', day(d)),
      msg('A', 'seni juda sevaman', day(d)), msg('B', 'Ich liebe dich auch', day(d)), msg('A', 'Wie war dein Tag?', day(d)), msg('B', 'хорошо, rahmat', day(d)));
  }
  const { msgs, names } = await L25.parseMessages({ name: 'Тест', type: 'personal_chat', id: 1, messages: ms }, { dayStart: 5 });
  const R = await L25.analyze(msgs, names, { period: 'all' });
  const M = L25.buildModel(R, {});
  const G = M.lang, sid = n => R.people.find(s => R.names[s] === n);
  assert.ok(G.multi);
  assert.deepEqual(new Set(G.sig.map(r => r.l)), new Set(['uz-latn', 'de', 'ru']));
  assert.equal(G.per[sid('A')].main, 'uz-latn');
  assert.equal(G.per[sid('B')].main, 'de');
  assert.equal(G.mixed, 28); // «хорошо, rahmat»
  assert.ok(G.per[sid('A')].switches > 0);
  assert.deepEqual(Object.fromEntries(G.love.map(r => [r.l, r.n])), { uz: 28, de: 28 });
  const on = L25.FRAMES.filter(f => f.ch === 'lang' && f.when(M)).map(f => f.id);
  for (const id of ['lang-share', 'lang-who', 'lang-mix', 'lang-switch', 'lang-love']) assert.ok(on.includes(id), id);
  assert.ok(L25.modelJSON(M).languages.share.length >= 3);
  // русская демо-переписка: один язык, глава не показывается
  const c = L25.makeDemoChat({ seed: 3 });
  const p = await L25.parseMessages(c, { dayStart: 5 });
  const R2 = await L25.analyze(p.msgs, p.names, { period: 'all' });
  const M2 = L25.buildModel(R2, {});
  assert.equal(M2.lang.multi, false);
  assert.equal(M2.lang.main, 'ru');
  assert.equal(L25.FRAMES.filter(f => f.ch === 'lang' && f.when(M2)).length, 0);
});

test('словоформы на других языках объединяются, русские — как раньше', () => {
  const groups = ws => { const m = new Map(); for (const w of ws) { const s = L.stem(L.norm(w)); if (!m.has(s)) m.set(s, []); m.get(s).push(w); } return [...m.values()].map(x => x.join('/')); };
  const same = ws => assert.equal(groups(ws).length, 1, ws.join(' '));
  const diff = ws => assert.equal(groups(ws).length, ws.length, ws.join(' '));
  same(['love', 'loves', 'loved', 'loving']); same(['miss', 'missing', 'missed', 'misses']); same(['baby', 'babies']);
  same(['liebe', 'lieben', 'liebes']); same(['Schatz', 'Schatzes']);
  same(['amore', 'amori']); same(['bello', 'bella']); same(['tesoro', 'tesori']);
  same(['jonim', 'jonimga', 'jonimni', 'jonimsan']); same(['kitoblar', 'kitoblarimizni']); same(['keldi', 'keldim']);
  same(['жоним', 'жонимга', 'жонимни']); same(['китоблар', 'китобларимизни']);
  same(['canım', 'canımı']); same(['aşkım', 'aşkımsın']);
  same(['котик', 'котика', 'котику']);
  // основы разных языков не склеиваются, русские слова с «узбекскими» окончаниями остаются русскими
  diff(['amore', 'love', 'liebe']);
  for (const w of ['карман', 'корни', 'долга', 'ким', 'едим', 'своим']) assert.ok(!L.stem(w).includes(':'), w);
});

test('язык пары: редкие слова на любом языке', async () => {
  for (const [w, r] of [['love', 0], ['amore', 0], ['jonim', 0], ['kitob', 0], ['жоним', 0], ['canım', 0], ['котик', 1]]) assert.equal(L.wordRarity(L.norm(w)), r, w);
  for (const w of ['schnuckiputz', 'pookie', 'cucciolotto', 'lolazorim']) assert.ok(L.wordRarity(L.norm(w)) >= 0.6, w);
  const ms = []; let i = 0;
  const add = (from, text) => ms.push(msg(from, text, new Date(Date.UTC(2026, 2, 1, 10) + ++i * 60000).toISOString().slice(0, 19)));
  for (let k = 0; k < 6; k++) {
    add('A', 'my little pookie, lolazorim, how are you'); add('B', 'pookie is fine, lolazorim is you');
    add('A', 'schnuckiputz, ich vermisse dich'); add('B', 'du bist mein schnuckiputz');
    add('A', 'bugun kitob oʻqidim'); add('B', 'qaysi kitob?');
  }
  const R = await run(ms);
  const words = L.coupleLanguage(R, false).words.map(x => x.w);
  for (const w of ['pookie', 'schnuckiputz', 'lolazorim']) assert.ok(words.includes(w), w);
  for (const w of ['kitob', 'you', 'dich', 'little']) assert.ok(!words.includes(w), w);
});
