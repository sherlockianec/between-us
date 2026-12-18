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

test('грамотность считается только по русским словам', async () => {
  const en = Array.from({ length: 40 }, (_, i) => msg('A', 'this is a long english sentence with many words', `2026-03-01T12:${String(i).padStart(2, '0')}:00`));
  const R = await run([...en, msg('A', 'незнаю', '2026-03-01T13:00:00'), msg('B', 'ок', '2026-03-01T13:01:00')]);
  assert.equal(R.grammar.A.words, 1, 'английские слова не входят в знаменатель');
  assert.equal(R.grammar.A.errors, 1);
});

test('чувствительные слова на других языках скрывают цитаты', () => {
  for (const t of ['my password is kitty', 'meine Adresse ist', 'il mio indirizzo', 'manzilim shu', 'паролим', 'mening parolim']) {
    assert.ok(L.SENSITIVE_RE.test(t), t);
  }
  assert.ok(!L.SENSITIVE_RE.test('ti amo tanto'));
});
