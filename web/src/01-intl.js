// ═══════════════════════════ Dictionaries: other languages, as people really type ═══════════════════════════
// В чатах пишут не по словарю: «yaxshi koʻraman» превращается в «yahshi koraman», «yaxwi kuraman», «yaxşi köraman»,
// «яхши кураман» (русская раскладка), «sni svaman». Перечислять все варианты вручную невозможно, поэтому слова здесь
// записаны один раз, в правильной латинице, а генератор строит регулярку, которая принимает все разумные написания,
// и сам переводит слово в узбекскую кириллицу (тоже с вариантами).
//
// Что допускается (узбекский):
//   oʻ → o' ó ò ŏ ô ö ō o u     gʻ → g' ğ gh g     sh → sh ş w     ch → ch ç     x ↔ h ↔ kh     q → q k
//   удвоенные гласные («sevamaaan», «jdaa»); с { drop: true } — пропуск гласных внутри слова («sni», «svmn», «krmn»)
//   кириллица: ў → ў у о, қ → қ к, ғ → ғ г, ҳ ↔ х (клавиатура без узбекских букв)
// Текст к этому моменту нормализован (нижний регистр, любой апостроф → «'», 3+ одинаковых буквы → одна).

const UZ_VOWELS = 'aeiou', UZC_VOWELS = 'аеиоуэяюўё';
// Единицы узбекской латиницы: диграфы считаются одной буквой.
const uzUnits = w => { const u = []; for (let i = 0; i < w.length;) { const two = w.slice(i, i + 2); if (["o'", "g'", 'sh', 'ch', 'ng'].includes(two)) { u.push(two); i += 2; } else u.push(w[i++]); } return u; };

function uzLatPattern(canon, opt = {}) {
  return canon.trim().split(/\s+/).map(w => {
    const units = uzUnits(w);
    return units.map((u, k) => {
      const vowel = UZ_VOWELS.includes(u) || u === "o'";
      let p;
      switch (u) {
        case "o'": p = "(?:o'|ó|ò|ŏ|ô|ö|ō|o|u)"; break;
        case "g'": p = "(?:g'|ğ|gh|g)"; break;
        case 'sh': p = '(?:sh|ş|w)'; break;
        case 'ch': p = '(?:ch|ç)'; break;
        case 'x': p = '(?:x|h|kh)'; break;
        case 'h': p = '(?:h|x)'; break;
        case 'q': p = '[qk]'; break;
        case "'": p = "'?"; break;
        case '-': p = '-?'; break;
        default: p = UZ_VOWELS.includes(u) ? u + '+' : reEsc(u);
      }
      return opt.drop && vowel && k > 0 && k < units.length - 1 ? `(?:${p})?` : p;
    }).join('');
  }).join('\\s*');
}

// Узбекская латиница → кириллица (для словарей: одна запись — две письменности).
const UZ_L2C_2 = { "o'": 'ў', "g'": 'ғ', sh: 'ш', ch: 'ч', ya: 'я', yo: 'ё', yu: 'ю', ye: 'е' };
const UZ_L2C_1 = { a: 'а', b: 'б', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п',
  q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з', "'": 'ъ', '-': '-' };
function uzLat2Cyr(s) {
  return s.split(/(\s+)/).map(w => {
    let r = '';
    for (let i = 0; i < w.length;) {
      const two = UZ_L2C_2[w.slice(i, i + 2)];
      if (two) { r += two; i += 2; continue; }
      const c = w[i];
      r += c === 'e' && i === 0 ? 'э' : (UZ_L2C_1[c] != null ? UZ_L2C_1[c] : c);
      i += 1;
    }
    return r;
  }).join('');
}
// Узбекская кириллица → латиница (для частотного словаря и стеммера).
const UZ_C2L = { 'ў': "o'", 'ғ': "g'", 'ш': 'sh', 'ч': 'ch', 'я': 'ya', 'ё': 'yo', 'ю': 'yu', 'е': 'e', 'э': 'e', 'ҳ': 'h', 'қ': 'q', 'ъ': "'",
  'а': 'a', 'б': 'b', 'д': 'd', 'ф': 'f', 'г': 'g', 'и': 'i', 'ж': 'j', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p',
  'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'в': 'v', 'х': 'x', 'й': 'y', 'з': 'z', 'ц': 'ts', 'ы': 'i', 'ь': '', 'щ': 'sh' };
const uzCyr2Lat = s => [...s].map(c => (UZ_C2L[c] != null ? UZ_C2L[c] : c)).join('');

function uzCyrPattern(cyr, opt = {}) {
  return cyr.trim().split(/\s+/).map(w => {
    const ch = [...w];
    return ch.map((c, k) => {
      const vowel = UZC_VOWELS.includes(c);
      let p;
      switch (c) {
        case 'ў': p = '[ўуо]'; break;
        case 'қ': p = '[қк]'; break;
        case 'ғ': p = '[ғг]'; break;
        case 'ҳ': p = '[ҳх]'; break;
        case 'х': p = '[хҳ]'; break;
        case 'э': p = '[эе]'; break;
        case 'ё': p = 'е'; break; // norm() уже превратил «ё» в «е»
        case 'ъ': p = 'ъ?'; break;
        default: p = reEsc(c) + (vowel ? '+' : '');
      }
      return opt.drop && vowel && k > 0 && k < ch.length - 1 ? `(?:${p})?` : p;
    }).join('');
  }).join('\\s*');
}
// Одна запись в латинице → регулярка для обеих письменностей.
// opt.script: 'lat' или 'cyr' — только одна письменность (для правил признаний, которые разделены по алфавиту)
const uzBoth = (canon, opt = {}) => [opt.script !== 'cyr' && uzLatPattern(canon, opt), opt.script !== 'lat' && uzCyrPattern(uzLat2Cyr(canon), opt)].filter(Boolean).join('|');
const uzAlt = (list, opt) => `(?:${list.map(x => uzBoth(x, opt)).join('|')})`;

// ── Узбекские признания ──
const UZ_LOVE_OBJ = ['seni', 'sizni', 'sani', 'seniyam', 'sizniyam', 'senii'];
const UZ_LOVE_MOD = ['juda', 'judayam', 'juda ham', 'ham', 'qattiq', "ko'p", 'chin dildan', 'jonimdan', 'cheksiz', 'shunaqa', 'shunday',
  'hammadan', "hammadan ko'p", "hammadan ko'proq", 'rosa', 'rosayam', "o'lgudek", 'telbalarcha', 'jinnilarcha', 'doim', 'har doim', 'hali ham'];
const UZ_LOVE_VERB = ['sevaman', "yaxshi ko'raman", 'sevib qoldim', 'sevib qolganman', 'sevib qolyapman', 'sevib qolibman',
  "yaxshi ko'rib qoldim", "yaxshi ko'rib qolganman", 'sevaveraman', 'sevishda davom etaman'];
const UZ_LOVE_NEG = ['sevmayman', 'sevmiman', 'sevmay qoldim', 'sevmaganman', 'sevolmayman', "yaxshi ko'rmayman", "yaxshi ko'rmiman",
  "yomon ko'raman", "yomon ko'rib qoldim"];
const UZ_LOVE_EXTRA = ['senga oshiqman', 'sanga oshiqman', 'sizga oshiqman', 'oshiqman senga', 'senga oshiq bo\'lib qoldim'];
const UZ_MEN_HAM = ['men ham', 'menam', 'man ham', 'menham'];
function uzLoveSource(script) {
  const D = { drop: true, script };
  // между словами фразы — \s+ (внутри устойчивого сочетания «yaxshikoraman» пробел можно пропустить)
  const obj = uzAlt(UZ_LOVE_OBJ, D), mod = `(?:${uzAlt(UZ_LOVE_MOD, D)}\\s+)*`, verb = uzAlt(UZ_LOVE_VERB, D), menHam = uzAlt(UZ_MEN_HAM, D);
  return `${obj}\\s+${mod}${verb}|${verb}\\s+${obj}|${menHam}\\s+(?:${obj}\\s+)?${mod}${verb}|${uzAlt(UZ_LOVE_EXTRA, D)}`;
}
// Дешёвая проверка до тяжёлых регулярок: в любом среднеазиатском признании (и в отрицании) есть один из этих корней.
const CA_LOVE_GATE = /сев|к[ўуоө]р|ошиқ|ошик|с[үу]й|д[ӯу]ст|s[eé]*v|sv|k\S{0,2}r|o[sş]h?iq|osiq|s[uü]y|jaks|zhaks|dust|turo/u;
LOVE_INTL.push(
  ['uz', LOVE_RX(uzLoveSource('lat')), LOVE_RX(uzAlt(UZ_LOVE_NEG, { drop: true, script: 'lat' })), 'lat', CA_LOVE_GATE],
  ['uz', LOVE_RX(uzLoveSource('cyr')), LOVE_RX(uzAlt(UZ_LOVE_NEG, { drop: true, script: 'cyr' })), 'cyr', CA_LOVE_GATE],
  // казахский, киргизский, таджикский — Узбекистан часто пишет и на них
  ['kk', LOVE_RX('(?:мен\\s+)?(?:сені|сени|seni)\\s+(?:сүйемін|суйемин|suyemin|süyemin|жақсы\\s+көремін|жаксы\\s+коремин|jaksy\\s+koremin|zhaksy\\s+koremin)|' +
    '(?:сүйемін|суйемин|жақсы\\s+көремін|жаксы\\s+коремин)\\s+(?:сені|сени)|сені\\s+сүйем'), LOVE_RX('сүймеймін|суймеймин|жақсы\\s+көрмеймін'), 'any', CA_LOVE_GATE],
  ['ky', LOVE_RX('(?:мен\\s+)?(?:сени|seni)\\s+(?:сүйөм|суйом|süyöm|suyom|жакшы\\s+көрөм|жакшы\\s+корем|jakshy\\s+korom)'), LOVE_RX('сүйбөйм|суйбойм'), 'any', CA_LOVE_GATE],
  ['tg', LOVE_RX('(?:ман\\s+)?(?:туро|turo)\\s+(?:дӯст|дуст|dust|dūst)\\s+(?:медорам|medoram)|(?:дӯстат|дустат|dustat)\\s+(?:медорам|medoram)|(?:ошиқат|ошикат|oshiqat)\\s+(?:шудам|shudam)'),
    LOVE_RX('(?:туро\\s+)?(?:дӯст|дуст)\\s+намедорам|dust\\s+namedoram'), 'any', CA_LOVE_GATE],
);
// «Голое» признание — всё сообщение состоит из «связок» и глагола: «men ham sevaman», «juda sevaman ❤️», «яхши кураман».
const LOVE_SOLO_RE = (() => {
  const D = { drop: true };
  const free = `(?:${uzAlt(['men', 'man', 'ham', 'menam', 'juda', 'judayam', 'qattiq', "ko'p", 'seni', 'sizni', 'cheksiz', 'jonim', 'azizim', 'rosa',
    'sevgilim', 'doim', 'hali'], D)}|ben|de|da|seni|çok|cok|ben de|я|тоже|мен|сени)`;
  const verb = `(?:${uzAlt(UZ_LOVE_VERB, D)}|seviyorum|seviyom|sevyorum|сүйемін|суйемин)`;
  return new RegExp(`^(?:${free}\\s+)*${verb}(?:\\s+${free})*$`, 'u');
})();

// ── Ласковые слова (узбекский) ──
// Записаны в правильной латинице с притяжательным окончанием; принимаются все написания, кириллица и окончания
// -jon, -gina, -ginam, -toy, -cham, -imsan, -imga…: «asalim», «asalginam», «асалим», «asaljonim».
const UZ_PETS = words(`jonim jonginam jononim jonajonim jonam azizim azizam sevgilim asalim shirinim shakarim novvotim qandim gulim
  tillam yulduzim osmonim olamim dunyoyim borlig'im umrim baxtim dilim dilbarim dildorim dildoram malakim malagim parizodim
  malikam shahzodam sultonim podshohim durdonam xazinam go'zalim chiroylim nozaninim nozigim erkam erkatoyim kichkintoyim jajjim
  qo'zim qo'zichog'im jo'jam polaponim mushugim ayiqcham quyoncham toychog'im bolajonim jinnim quyoshim yuragim qalbim hayotim
  bahorim bag'rim yosumanim farishtam sog'inchim ishqim pariruhsoram mahbubam lolazorim pariro'yim gulshanim tumorim munchog'im
  ko'zmunchog'im chamanzorim jumbog'im tilsimim xonzodam parivash parisifatim g'uncham oromim nigorim sanamim oyimqiz oftobim
  mehribonim suyuklim yorim yorginam dilafruzim nurim`);
// без падежных окончаний (-ga, -ni): «baxtimga» — это «к счастью», а не обращение
const UZ_PET_SUFFIX = ['', 'jon', 'jonim', 'gina', 'ginam', 'ginamsan', 'san', 'toy', 'toyim', 'cham'];
function uzPetSource(canon) {
  // jonim → jon + (im | imjon | ginam | jonim …); farishtam → farishta + (m | mjon | ginam …); parivash → parivash + (im | jon …)
  let base = canon, poss = '';
  if (/[^aeiou]im$/.test(canon) && canon.length > 4) { base = canon.slice(0, -2); poss = 'im'; }
  else if (/[aeiou]m$/.test(canon) && canon.length > 4) { base = canon.slice(0, -1); poss = 'm'; }
  // без притяжательного окончания (parivash) окончание необязательно; с ним — обязательно, чтобы «olam» (мир) не стало «olamim»
  const tails = [...new Set(poss ? [...UZ_PET_SUFFIX.map(s => poss + s), 'ginam', 'gina', 'jonim', 'ginamsan'] : ['im', 'jon', 'jonim', 'ginam'])];
  const q = poss ? '' : '?';
  const lat = `${uzLatPattern(base)}(?:${tails.map(t => uzLatPattern(t)).join('|')})${q}`;
  const cyr = `${uzCyrPattern(uzLat2Cyr(base))}(?:${tails.map(t => uzCyrPattern(uzLat2Cyr(t))).join('|')})${q}`;
  return `${lat}|${cyr}`;
}
// если слово уже было в общем словаре (jonim, malikam…), узбекские варианты добавляются к нему
for (const p of UZ_PETS) CUTE_WORDS[p] = CUTE_WORDS[p] ? `${CUTE_WORDS[p]}|${uzPetSource(p)}` : uzPetSource(p);

// Ласковые обращения из нескольких слов — ищутся во всём сообщении («gullar malikasi», «mi amor», «жизнь моя»).
const CUTE_PHRASES = {};
for (const p of [`gullar malikasi`, `olamim chirog'i`, `hayotim bog'ining sarvi ravoni`, `nafis niholim`, `oromim bekasi`,
  `ko'zimning qorachig'i`, `ko'zimning nuri`, `yuragimning parchasi`, `jonimning joni`, `umr yo'ldoshim`, `hayotimning mazmuni`,
  `qalbim sultoni`, `qalbim malikasi`, `yuragim egasi`, `ko'z munchog'im`, `dunyodagi eng go'zal`, `yuragimning bir parchasi`])
  CUTE_PHRASES[p] = uzBoth(p);
Object.assign(CUTE_PHRASES, {
  // «amore mio», «mi amor», «mon amour» не нужны: «amore/amor/amour» уже есть среди отдельных слов
  'my love': 'my\\s+love', 'mi vida': 'mi\\s+vida', 'mi cielo': 'mi\\s+cielo', 'mi reina': 'mi\\s+reina',
  'mon cœur': 'mon\\s+c(?:œ|oe|o)ur', 'ma puce': 'ma\\s+puce', 'mon ange': 'mon\\s+ange', 'mon chou': 'mon\\s+chou',
  'vita mia': 'vita\\s+mia',
});

// ── Ритуалы: как пишут на самом деле ──
const UZ_RITUALS = {
  'доброе утро': ['xayrli tong', 'xayirli tong', 'tongingiz xayrli bo\'lsin', 'tonging xayrli bo\'lsin', 'tong muborak', 'xayrli tonglar'],
  'спокойной ночи': ['xayrli tun', 'xayirli tun', 'tuningiz xayrli bo\'lsin', 'tuning xayrli o\'tsin', 'shirin tushlar', 'shirin tush ko\'r',
    'yaxshi uxla', 'yaxshi uxlang', 'tinch uxla', 'yaxshi dam ol'],
  'скучаю': ['sog\'indim', 'seni sog\'indim', 'sog\'inib ketdim', 'sog\'inyapman', 'sog\'invopman', 'sog\'invotman', 'sog\'inopman', 'sog\'inaman',
    'sog\'indingmi'],
  'спасибо': ['rahmat', 'katta rahmat', 'sog\' bo\'l', 'sog\' bo\'ling', 'sag\'bol', 'tashakkur', 'minnatdorman', 'rahmatlar'],
  'прости': ['kechirasan', 'kechirasiz', 'kechir', 'kechiring', 'kechirgin', 'meni kechir', 'uzr', 'uzur', 'uzr so\'rayman', 'afv et'],
  'целую': ['o\'paman', 'o\'pib qolaman', 'o\'pib qo\'yaman', 'o\'pdim', 'o\'pich', 'o\'pichlar'],
  'обнимаю': ['quchoqlayman', 'quchoqlab olaman', 'quchoqlab qolaman', 'quchoqlab o\'paman', 'bag\'rimga bosaman', 'quchog\'imga olaman'],
};
// Другие языки: чатовые сокращения и опечатки (en, de, it, es, fr, tr, ru, русский латиницей, kk, ky, tg).
const INTL_RITUALS = {
  'доброе утро': `gud mo+rning|gud mrng|gd mrng|mrng|g'?morning|rise and shine|gumo|bongiorno|buond[iì]|buen d[ií]a|bn dia|bjr|gnydn|` +
    `добрае утро|утро доброе|добрутро|доброго утречка|dobroe utro|dobrogo utra|qayyrly tan|қайырлы таң|кайырлы тан|субҳ ба хайр|subh ba khayr`,
  'спокойной ночи': `gn8|gnite|gnight|g'night|gud nyt|good nite|sleep tight|gute n8|notte notte|que descanses|dulces sueños|bne nuit|dors bien|` +
    `fais de beaux r[êe]ves|iyi gclr|tatl[ıi] r[üu]yalar|спок ночи|споки ноки|спокойки|спокойной ночки|приятных снов|доброй ночи|сладеньких|` +
    `spokoinoi nochi|spokojnoj nochi|spoki|қайырлы түн|кайырлы тун|шаби хуш|shabi khush`,
  'скучаю': `mis+ u|missin u|imu|imy|imysm|mi manki|mi mank|te extrano|te hecho de menos|tu me manque|tu m'manques|[öo]zl[üu]yorum|` +
    `саскучил${L}*|skuchayu|skuchaiu|soskuchil${L}*|сағындым|сагындым|sagyndym|пазмон шудам|pazmon shudam`,
  'спасибо': `thank u|thanku|thnx|tnx|thanx|tyvm|dnk|grz|grax|grcs|mrc|mrci|t[şs]k|t[şs]kr|eyvallah|спасибки|спасибочки|сяп|мерси|` +
    `spasibo|spasiba|spsb|sps|рақмет|рахмет|rahmet|ыракмат`,
  'прости': `srry|sowwy|my bad|tml|scs|perdonami|disculpa|perdóname|dsl|affet beni|прасти|сорян|prosti|izvini|кешір${L}*|кешир${L}*`,
  'целую': `mwah|muah|smooch|kissies|kussi|busserl|besitos|bss|muak|bsx|bizou|biz|je t'embrasse|[öo]pt[üu]m|muck|mck|[öo]p[üu]c[üu]k|` +
    `цэлую|цём|цем|цмок|поцелуйчик|муа|tseluyu|celuyu|chmok`,
  'обнимаю': `hugz|cuddles|fdg|abbraccione|abrazote|gros c[âa]lin|sar[ıi]l|хочу обнять|obnimayu`,
};
for (const [k, list] of Object.entries(UZ_RITUALS)) RITUALS[k] += '|' + uzAlt(list, { drop: true });
for (const [k, src] of Object.entries(INTL_RITUALS)) RITUALS[k] += '|' + src;

// ── Грамотность на других языках: частые ошибки «как пишут» → «как правильно» ──
// Только однозначные ошибки: не опечатки в одну букву и не сленг («u», «thx», «cmq»), не пропущенные ударения и апострофы —
// это стиль чата, а не безграмотность. Для узбекского — путаница x/h («raxmat», «xozir», «yahshi»), главная ошибка в чатах.
const INTL_ERRORS_SRC = {
  en: `alot:a-lot definately:definitely definatly:definitely defenitely:definitely definitly:definitely recieve:receive recieved:received
    untill:until wich:which becuase:because becasue:because beleive:believe belive:believe seperate:separate seperately:separately
    tommorow:tomorrow tomorow:tomorrow tommorrow:tomorrow occured:occurred goverment:government wierd:weird truely:truly arguement:argument
    accomodate:accommodate begining:beginning comming:coming finaly:finally freind:friend freinds:friends neccessary:necessary necesary:necessary
    noone:no-one realy:really suprise:surprise suprised:surprised thier:their beatiful:beautiful beautifull:beautiful buisness:business
    calender:calendar embarassed:embarrassed enviroment:environment existance:existence foriegn:foreign grammer:grammar happend:happened
    immediatly:immediately independant:independent knowlege:knowledge libary:library noticable:noticeable occassion:occasion persue:pursue
    prefered:preferred publically:publicly reccomend:recommend recomend:recommend rember:remember remeber:remember rythm:rhythm
    sincerly:sincerely succesful:successful sucessful:successful tounge:tongue unfortunatly:unfortunately wether:whether writting:writing
    dissapointed:disappointed dissapear:disappear excercise:exercise hieght:height lenght:length peice:piece priviledge:privilege
    probaly:probably probly:probably sentance:sentence similiar:similar speach:speech stoped:stopped strenght:strength gratefull:grateful
    greatful:grateful hopefuly:hopefully basicly:basically acually:actually actualy:actually absolutly:absolutely apparantly:apparently
    completly:completely especialy:especially exellent:excellent familar:familiar interresting:interesting intresting:interesting
    lonley:lonely mabye:maybe maybee:maybe myslef:myself ofcourse:of-course personaly:personally pleasent:pleasant someting:something
    somthing:something togheter:together togather:together whereever:wherever alright:alright`,
  de: `vieleicht:vielleicht vileicht:vielleicht villeicht:vielleicht fileicht:vielleicht eigendlich:eigentlich eigentlig:eigentlich
    nähmlich:nämlich nämlig:nämlich standart:Standard wiederrum:wiederum tolleranz:Toleranz agressiv:aggressiv maschiene:Maschine
    rythmus:Rhythmus rhytmus:Rhythmus bischen:bisschen garnicht:gar-nicht garnich:gar-nicht seperat:separat interressant:interessant
    intressant:interessant warscheinlich:wahrscheinlich wahrscheindlich:wahrscheinlich ziehmlich:ziemlich ziemlig:ziemlich packet:Paket
    addresse:Adresse sympatisch:sympathisch symphatisch:sympathisch entgültig:endgültig reperatur:Reparatur morgends:morgens nacher:nachher
    wiederhohlen:wiederholen irgentwie:irgendwie irgentwas:irgendwas irgentwann:irgendwann irgentwo:irgendwo nirgens:nirgends
    ausversehen:aus-Versehen aufjedenfall:auf-jeden-Fall zumindestens:zumindest wiso:wieso weis:weiß`,
  it: `qual'è:qual-è pò:po' propio:proprio daccordo:d'accordo avvolte:a-volte efficente:efficiente sufficente:sufficiente scenza:scienza
    coscenza:coscienza perchè:perché poichè:poiché affinchè:affinché finchè:finché benchè:benché nè:né pultroppo:purtroppo purtoppo:purtroppo
    aereoporto:aeroporto areoporto:aeroporto beneficienza:beneficenza metereologico:meteorologico eccezzionale:eccezionale eccezzione:eccezione
    ingegniere:ingegnere accellerare:accelerare sopratutto:soprattutto qualcosaltro:qualcos'altro unaltra:un'altra unaltro:un-altro`,
  es: `haiga:haya aiga:haya aver:a-ver aser:hacer aora:ahora haora:ahora enserio:en-serio osea:o-sea aveces:a-veces porfavor:por-favor
    almenos:al-menos haci:así iva:iba ivan:iban vien:bien bamos:vamos vueno:bueno emos:hemos dijistes:dijiste fuistes:fuiste
    hicistes:hiciste vistes:viste nadien:nadie dijieron:dijeron atravez:a-través travez:través enves:en-vez`,
  pt: `concerteza:com-certeza derrepente:de-repente porisso:por-isso enchergar:enxergar excessão:exceção
    previlégio:privilégio menas:menos seje:seja esteje:esteja beneficiente:beneficente impecilho:empecilho`,
  fr: `malgrès:malgré malgrés:malgré parmis:parmi connection:connexion aparemment:apparemment apparament:apparemment biensur:bien-sûr
    sava:ça-va dévelopement:développement developement:développement aujourdhui:aujourd'hui rapeler:rappeler apeller:appeler apeler:appeler
    ortographe:orthographe pourquoit:pourquoi néamoins:néanmoins neamoins:néanmoins enfaite:en-fait aprés:après trés:très vraiement:vraiment
    vraimant:vraiment quelqu'un:quelqu'un`,
  tr: `herkez:herkes yanlız:yalnız yalnış:yanlış birşey:bir-şey herşey:her-şey hiçbirşey:hiçbir-şey orjinal:orijinal şöför:şoför
    malesef:maalesef eşortman:eşofman yada:ya-da deyil:değil birsey:bir-şey hersey:her-şey traş:tıraş pantalon:pantolon
    laboratuar:laboratuvar meyva:meyve yanlıs:yanlış şarz:şarj ünvan:unvan sürpiz:sürpriz süpriz:sürpriz profösör:profesör hergün:her-gün
    herzaman:her-zaman hiçbirzaman:hiçbir-zaman`,
  'uz-latn': `raxmat:rahmat raxmet:rahmat xozir:hozir xozirgi:hozirgi xozircha:hozircha xamma:hamma xammasi:hammasi xammaga:hammaga xam:ham
    xa:ha yahshi:yaxshi yahshimisan:yaxshimisan yahshimisiz:yaxshimisiz yahshiman:yaxshiman xayot:hayot xech:hech xali:hali xaligacha:haligacha
    xafta:hafta xar:har hato:xato hursand:xursand hohlayman:xohlayman hohlasang:xohlasang habar:xabar hayr:xayr hotin:xotin xaqida:haqida
    xaqiqat:haqiqat xaqiqatan:haqiqatan havotir:xavotir hudo:xudo xamisha:hamisha xamsha:hamisha xayvon:hayvon xavas:havas xavo:havo
    xikoya:hikoya xukumat:hukumat xujjat:hujjat xurmat:hurmat hona:xona xozr:hozir`,
};
// Узбекская кириллица: «ҳ» вместо «х» — ошибка всегда (такую букву набирают специально);
// «х» вместо «ҳ» — только если в том же сообщении есть ў/қ/ғ/ҳ (значит, узбекская раскладка под рукой).
const UZC_ERR_ALWAYS = 'яҳши:яхши ҳайр:хайр ҳато:хато ҳабар:хабар ҳурсанд:хурсанд ҳоҳлайман:хоҳлайман ҳотин:хотин ҳона:хона';
const UZC_ERR_KB = 'хозир:ҳозир хамма:ҳамма хаммаси:ҳаммаси хам:ҳам ха:ҳа рахмат:раҳмат хаёт:ҳаёт хеч:ҳеч хали:ҳали хафта:ҳафта хар:ҳар хақида:ҳақида хақиқат:ҳақиқат';
const parseErr = s => new Map(s.trim().split(/\s+/).map(p => { const i = p.lastIndexOf(':'); return [p.slice(0, i), p.slice(i + 1).replace(/-/g, ' ')]; }).filter(([a, b]) => a !== b.replace(/ /g, '-') && a !== b));
const INTL_ERRORS = Object.fromEntries(Object.entries(INTL_ERRORS_SRC).map(([l, s]) => [l, parseErr(s)]));
INTL_ERRORS['uz-cyrl'] = parseErr(UZC_ERR_ALWAYS);
const UZC_ERRORS_KB = parseErr(UZC_ERR_KB);
// «should of», «could of» вместо «should have»
const EN_OF_RE = /(?<![a-z'])(should|could|would|must|might)\s+of(?![a-z'])/gu;
// Сленг и сокращения на других языках — стиль, не ошибки (как «щас» и «спс»)
const INTL_SLANG = {
  en: 'u ur r ya thx thnx tnx pls plz pleez idk imo imho btw tbh omg wtf ppl bc cuz coz gonna wanna gotta gimme lemme dunno yall nvm rn ikr smh brb ttyl k kk np ty tysm',
  de: 'hdl lg vllt vlt ka kp bb mfg gn8 nen ne nich nix bissl jz grad',
  it: 'cmq nn xk xke xché tvb tt qlc qnd sn cm dv anke ke ki nn tvtb',
  es: 'q k xq pq tb tmb bn xfa xd tqm ntp mñn dnd porfa',
  pt: 'vc vcs tb tbm pq blz kd msm hj td fds bjs',
  fr: 'slt cc bcp mdr ptdr jsp jpp tkt dsl stp pk pcq dac bjr bsr',
  tr: 'slm nbr tmm kib bi slm mrb tşk tsk eyw',
  'uz-latn': 'slm rhmt rmt nma nmaga qlesan qlysan',
  'uz-cyrl': 'слм рхмт нма',
};
const INTL_SLANG_SETS = Object.fromEntries(Object.entries(INTL_SLANG).map(([l, s]) => [l, new Set(s.split(/\s+/))]));
const INTL_ERR_CAT = 'другие языки';
