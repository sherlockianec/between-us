// ═══════════════════════════ Dictionaries ═══════════════════════════
// Словари. Их можно дополнять прямо здесь (простые списки) или в приложении: «Настройки → Словари».
// Все слова — в нижнем регистре, «ё» пишется как «е».

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const WEEKDAYS_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];

const words = s => s.split(/\s+/).filter(Boolean);

// Служебные слова: местоимения, предлоги, союзы, частицы, вспомогательные глаголы.
const STOPWORDS_BASE = words(`
я ты он она оно мы вы они меня тебя его ее нас вас их мне тебе ему ей нам вам им мной мною тобой тобою ею нею ими нами вами
него нее ней нему ним них нем тя мя
мой моя мое мои моего моей моему моим моих моими мою твой твоя твое твои твоего твоей твоему твоим твоих твоими твою
свой своя свое свои своего своей своему своим своих своими свою наш наша наше наши нашего нашей нашему нашим наших нашими нашу
ваш ваша ваше ваши вашего вашей вашему вашим ваших вашими вашу
этот эта это эти этого этой этому этим этих этом эту тот та то те того той тому тем тех том ту
такой такая такое такие таким такого такую таких так тут там здесь где когда как что чтобы чем кто кого кому ком чего чему
зачем почему потому поэтому который которая которое которые которого которой которых которую которым куда откуда сюда туда оттуда отсюда
и а но или да нет не ни же ли бы б уже еще все всего всех всем весь вся всю всеми всегда очень тоже также только
даже вот ну в во на с со к ко по о об обо от до из за для без у при про под над перед через между после около из-за из-под
был была было были быть буду будет будем будешь будете будут есть сейчас потом тогда теперь стал стала стало стали
можно надо нужно нужен нужна нужны хочу хочешь хочет хотим хотите хотят хотела хотел хотели могу может можешь можем могут могла мог могли
сам сама сами само самим самой себя себе собой какой какая какие какое каким какую каких каждый каждая каждое если раз
ага угу ок окей либо нибудь то-то вроде более менее много мало чуть немного
где-то кто-то что-то как-то какой-то какая-то какие-то когда-то чем-то чего-то кого-то кому-то куда-то зачем-то почему-то
сегодня завтра вчера уж ведь разве лишь хоть хотя пусть пока сразу снова опять
делать делаю делаешь делает сделать сделал сделала говорю говоришь сказал сказала знаю знаешь думаю думаешь
все-таки однако зато причем притом
the a an and or but i you he she it we they me my your yours to of in on at for with is are was were be been
this that these those not no yes ok so just do does did don't dont im i'm it's its have has had will would can what
`);

// ── Многоязычность ──
// Переписка часто идёт на нескольких языках сразу. Чтобы статистика не перекашивалась в сторону русского,
// словари ниже дополнены английским, немецким, итальянским, узбекским (латиница и кириллица),
// а также испанским, французским, португальским и турецким. Интерфейс остаётся русским.
// Апострофы в узбекской латинице (oʻ, gʻ — ʻ ʼ ‘ ’ `) при разборе приводятся к обычному «'».
const STOPWORDS_INTL = words(`
am is are was were being has having does doing an the and but if or because as until while of at by for with about against
between into through during before after above below to from up down out off over under again further then once here there
when where why how all any both each few more most other some such nor only own same than too very can will just should now
myself yourself him his her hers its ours they them their theirs which who whom what's that's there's he's she's we're they're
you're youre i've ive i'll ill i'd you'll you've isn't wasn't aren't weren't doesn't didn't don't can't cant won't wont
wouldn't couldn't shouldn't haven't hasn't u ur ya yeah yep yup nope okay oh ah uh um hmm wow oops lol also get got go going
gonna wanna gotta like really would could one know think well even still back want much maybe yet let let's
ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen mein meine meinen meinem meiner meins dein deine deinen
deinem deiner sein seine seinen seinem ihre ihren ihrem unser unsere euer eure der die das den dem des ein eine einen einem
einer und oder aber doch denn weil dass daß wenn als wie wo was wer warum wieso weshalb nicht kein keine keinen keiner nein ja
ist bin bist sind seid war warst waren wird wirst werden wurde hat habe hab hast haben hatte hätte kann kannst können muss
musst müssen will willst soll sollte würde mit von zu zum zur im an am auf aus bei nach für über unter vor durch gegen ohne um
bis so auch noch schon nur mal jetzt dann da hier dort sehr ganz immer nochmal gerade halt eben ok okay ach na ne nee jo jap
genau man gibt geht alles alle viel mehr etwas nichts heute morgen gestern grad bisschen
io tu lui lei noi voi loro mi ti si ci vi lo la li le gli ne il i un uno una di da in con su per tra fra del della dello dei
degli delle al allo alla ai agli alle dal dalla dai dalle nel nello nella nei nelle sul sulla sui sulle e ed o ma se che chi
cosa come dove quando perché perche anche ancora già gia non no sì è e' sono sei siamo siete era ero eri ho hai ha abbiamo
avete hanno avevo fare fatto faccio fai fa sto stai sta stiamo molto tanto poco più piu meno così cosi poi allora quindi
questo questa questi queste quello quella quelli quelle mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra
vostro vostra boh beh eh ah oh mah dai va vabbè vabbe tutto tutti tutta tutte solo proprio qui qua lì là c'è ce oggi domani
ieri adesso ora
men sen u biz siz ular meni seni uni bizni sizni ularni menga senga unga bizga sizga ularga mening sening uning bizning
sizning ularning menda senda unda bizda sizda mendan sendan undan va ham yoki lekin ammo biroq chunki agar bilan uchun bu shu
o'sha osha ana mana bunda shunda qanday qanaqa nima nimaga nega qayer qayerda qayerga qachon kim qancha necha ha xa yo'q yoq
xo'p xop mayli emas edi ekan bor kerak bo'ldi boldi bo'lsa bo'ladi buladi juda endi hali hozir xozir keyin oldin yana faqat
hamma hammasi bir deb degan dedi da ku-da ku chi mi-a ok bugun ertaga kecha
мен сен биз сиз улар мени сени уни бизни сизни уларни менга сенга унга бизга сизга уларга менинг сенинг унинг бизнинг
сизнинг уларнинг ва ҳам хам ёки лекин аммо бироқ чунки агар билан учун бу шу ўша ана мана қандай қанақа нима нимага нега
қаер қаерда қачон ким қанча неча ҳа йўқ йук хўп хоп майли эмас эди экан бор керак бўлди болди бўлса бўлади жуда энди ҳали
ҳозир кейин олдин яна фақат ҳамма ҳаммаси бир деб деган деди бугун эртага кеча
yo tú tu él ella nosotros vosotros ellos me te se nos os lo la los las le les un una unos unas el de del al en con por para
y o pero si que qué como cómo donde dónde cuando cuándo porque porqué es soy eres somos son está estoy estás estamos están
muy más mas ya sí también bueno pues mi mis tu tus su sus este esta esto ese esa eso hay
je tu il elle nous vous ils elles me te se le la les un une des du de au aux et ou mais si que qui quoi comme où quand parce
est suis es sommes êtes sont ai as avons avez ont pas ne plus très tres aussi bien mon ma mes ton ta tes son sa ses ce cette
ces ça ca c'est j'ai oui non alors donc voilà voila
eu você voce ele ela nós nos eles elas o os um uma uns umas do da dos das no na nos nas em com por para e ou mas se que
como onde quando porque é sou está estou não sim muito mais também tambem meu minha seu sua isso isto esse essa
ben sen o biz siz onlar beni seni onu bizi sizi onları bana sana ona bize size onlara benim senin onun bizim sizin ve veya
ama fakat çünkü eğer ile için bu şu ne nasıl neden niye nerede ne zaman kim evet hayır yok var değil çok daha bir de da mi
mı mu mü şey şimdi sonra
`);

// Вводные слова и конструкции (вне рейтингов, но не «паразиты»).
const INTRO_WORDS = words(`
кажется наверное наверно возможно конечно разумеется например впрочем во-первых во-вторых во-третьих
итак следовательно естественно очевидно правда видимо вероятно пожалуй безусловно действительно вообще-то
`);
const INTRO_PHRASES = ['может быть', 'скорее всего', 'по-моему', 'в конце концов', 'между прочим', 'честно говоря',
  'по правде', 'в любом случае', 'с одной стороны', 'с другой стороны', 'как бы то ни было'];

// Междометия (вне рейтингов слов; смех считается отдельно).
const INTERJECTIONS = words(`
ой ай ах ох эх ух ух-ты ого эм хм хмм мм ммм э ээ а аа оу уф фух фу тьфу бе ой-ой ай-ай ох-ох
вау упс опа оп опачки ура увы ой-ей тсс ня мяу о ы ыы
oh ah eh uh um umm hmm hm mmm wow oops whoa yay ugh ooh aww aw ach och oje ohje ups hui juhu uff mah boh beh ehm ehi
voy voy-bo' voybo' uh-uh ey eyy войбо вой эй ay oi ouf hein ya
`);

// Слова-паразиты, включая многословные и разговорные варианты.
const FILLERS = [
  'ну', 'ну вот', 'типа', 'типо', 'короче', 'кароче', 'короч', 'кароч', 'как бы', 'какбы', 'как-бы',
  'вообще', 'ваще', 'вапще', 'вообщем', 'в общем', 'в общем-то', 'блин', 'просто', 'вот', 'значит', 'собственно',
  'это самое', 'так сказать', 'реально', 'рил', 'прям', 'прямо', 'кстати', 'походу', 'чисто',
  'в принципе', 'впринципе', 'капец', 'жесть', 'ладно', 'лан', 'норм', 'мб', 'на самом деле', 'по сути',
  'буквально', 'слушай', 'слышь', 'понимаешь', 'как его', 'короче говоря', 'по факту', 'в целом',
  'получается', 'так-то', 'конкретно', 'щас', 'ща', 'как говорится', 'знаешь', 'видишь ли', 'допустим',
  'то есть', 'тоесть', 'типа того', 'и всё такое', 'и все такое',
  // en
  'basically', 'literally', 'actually', 'you know', 'i mean', 'kind of', 'kinda', 'sort of', 'sorta', 'whatever',
  // de
  'halt', 'quasi', 'sozusagen', 'irgendwie', 'eigentlich', 'also', 'naja', 'weißt du', 'oder so',
  // it
  'cioè', 'cioe', 'tipo', 'praticamente', 'insomma', 'diciamo', 'comunque', 'in pratica',
  // uz
  'xullas', 'haligi', 'xaligi', 'anaqa', "ya'ni", 'yani', 'manavi', 'umuman olganda', 'хуллас', 'ҳалиги', 'халиги', 'анақа', 'яъни',
];

// Сленг и намеренные сокращения: это СТИЛЬ, а не ошибки.
const SLANG_WORDS = new Set(words(`
щас ща щя чо че чет чето ваще воще тока токо канеш канешн кароче кароч норм спс пж пжлст плиз мб оч хз пасиб пасиба
прив збс лан ладн нзч нз оке окей ок кек лол рил чел пон спок споки инфа сорян сори пасибки кринж краш изи го пруф
имхо лайк рофл агонь нормас сорри
`));

// Ласковые обращения: подпись → регулярка по слову.
// Любая строчная буква: кириллица (включая узбекские ў қ ғ ҳ), латиница с диакритикой, узбекский апостроф.
const L = "[а-яёa-zà-öø-ÿßœçğışñўқғҳ']";
const CUTE_WORDS = {
  'котик': `кот(ик|ичек|ичка|еночек|енок|ька|ейка)${L}*|котя|коть|кошеч${L}*|кис(онька|уля|ка|ик|онок)${L}*|киса|кису|кисе|кисуль${L}*`,
  'зайка': `зай(ка|чик|чонок|ушка|ец|ченок|ки|ку|ке|кой|чику|чика)${L}*|зая|заюш${L}*|заинь${L}*|зайч${L}*`,
  'солнышко': `солныш${L}*`,
  'малыш': `малыш${L}*`,
  'любимый': `любим(ый|ая|ое|ка|ки|ую|ого|ой|ому|ым|чик|ушка|еньк)${L}*|любимк${L}*`,
  'родной': `родн(ой|ая|ую|ого|ульк|енький|енькая|уля|уль)${L}*`,
  'милый': `мил(ый|ая|ашка|аш|ую|ого|енький|енькая)${L}*|милашк${L}*`,
  'пупсик': `пупс${L}*|пусик${L}*|пусь${L}*|пуся|пусечк${L}*`,
  'рыбка': `рыбк${L}*|рыбонь${L}*`,
  'сладкий': `сладк(ий|ая|ое|ую|ого)|сладень${L}*|сладус${L}*`,
  'лапочка': `лап(очк|ул|уль|усик|онька|ушк)${L}*`,
  'красотка': `красотк${L}*|красавиц${L}*|красавчик${L}*|красоточк${L}*`,
  'принцесса': `принцесс${L}*|королевишн${L}*`,
  'медвежонок': `медвежон${L}*|медведик${L}*|мишутк${L}*`,
  'булочка': `булочк${L}*|пирожоч${L}*|пончик${L}*|плюшк${L}*|бусинк${L}*|бусин(а|ка|очка)`,
  'сокровище': `сокровищ${L}*`,
  'детка': `детк${L}*|baby|babe|бейб${L}*|бэйби`,
  'мур': `мур+|мурр${L}*|мурчал${L}*`,
  'honey': `honey|hun|hon|sweetie|sweetiepie|cutie|cutiepie|darling|sweetheart|bae|babygirl|babyboy|pumpkin|cupcake`,
  // de
  'schatz': `schatz|schatzi|schätzchen|schatzilein|liebling|liebste|liebster|liebes`,
  'mausi': `maus|mausi|mäuschen|hase|hasi|häschen|bärchen|spatz|spatzi|süße|süßer|suesse|schnucki|engelchen`,
  // it
  'amore': `amore|amoruccio|amorino|amorina|amor|amour|amorcito`,
  'tesoro': `tesoro|tesorino|tesorina|piccola|piccolo|piccolina|piccolino|cucciol[oa]|cucciolott[oa]|patatin[oa]|stellina|bimba|cariño|carino|chéri|chérie|cherie|chouchou`,
  'princess': `princess|prinzessin|principessa|princesa|princesse|prenses${L}*`,
  // tr
  'aşkım': `aşkım|askim|aşkim|askm|ajkm|canım|canim|cnm|bebeğim|bebegim|tatlım|tatlim|hayatım|hayatim`,
  'birtanem': `birtanem|bitanem|gülüm|gulum|kuzum|balım|balim|yavrum|meleğim|melegim|güzelim|guzelim`,
  // ru (добавлено), kk, tg
  'золотко': `золотк${L}*|золотце|муся|мусь${L}*`,
  'жаным': `жаным|жаным${L}*|zhanym|janym|күнім|куним|ботам|балапаным|жаным-ау`,
  // Узбекские ласковые слова (их больше ста, со всеми вариантами написания) — в 01-intl.js
};

// Признания в любви: глагол рядом с «тебя/you», без отрицания перед глаголом.
// Разговорные и ошибочные формы: «лю тебя», «я тя лю», «лублю тибя», «любю».
const LOVE_VERBS = new Set(words('люблю обожаю лю лублю любю люблу лючу'));
const LOVE_OBJECTS = new Set(words('тебя тя тибя тбя тея тебяя'));
// Слова, из которых может состоять «голое» признание: «и я тебя», «люблю очень-очень», «я тоже люблю»
const LOVE_FREE_WORDS = new Set(words(`я тоже и тебя тя очень сильно так безумно больше всех на свете всего сердца
  жизни очень-очень оч да ну а еще сильнее бесконечно до луны обратно навсегда всегда тож тожи ты знаешь
  же вот как мой моя солнце зай котик малыш люблю обожаю`));
const NEGATIONS = new Set(words('не нет никогда ни'));
// После «люблю» — это не признание собеседнику: «люблю его», «люблю это», «люблю, когда…»
const LOVE_OTHER_OBJECT = new Set(words(`его ее их маму папу родителей брата сестру кота собаку это эту этот эти
  такое такие так как что чтоб чтобы тот ту то те твою твоего твой твои себя всех вас`));
const LOVE_PHRASE_RE = /(?<![а-яa-z])(влюбл[её]н[а-я]* в тебя|влюбилась в тебя|влюбился в тебя|без ума от тебя|втюрил(?:ся|ась) в тебя)(?![а-яa-z])/u;
const LOVE_EN_RE = /(?<![a-z'])(?:i\s+)?(?:(don'?t|do not|never)\s+)?(?:love|luv)\s+(?:you|u|ya)(?![a-z])|(?<![a-z])(ily|ilu|ilysm)(?![a-z])/giu;

// Признания на других языках: [код языка, признание, отрицание, алфавит]. Алфавит ('lat', 'cyr', 'any') — чтобы не гонять
// латинские правила по кириллическому сообщению и наоборот. Текст уже нормализован (нижний регистр, апостроф «'»,
// 3+ одинаковых буквы сжаты: «ti amooo» → «ti amo»). Сначала из предложения вырезается отрицание («ich liebe dich nicht»,
// «non ti amo», «je t'aime pas»), потом считаются признания. Вопрос («ti amo?») — неоднозначно, как и в русском.
// Коды — те же, что у определителя языка (02-lang.js). Узбекский, казахский, киргизский и таджикский добавляет 01-intl.js.
const LOVE_RX = s => new RegExp(NL + '(?:' + s + ')' + NR, 'gu');
const LOVE_INTL = [
  ['ru', LOVE_RX('лав\\s*ю|ай\\s*лав\\s*ю|айлавью|лавью|ялюблютебя|ятебялюблю|люблютебя|тебялюблю|лютебя|ятялю'), null, 'cyr', /лав|лю/u],
  ['ru-latn', LOVE_RX("(?:ya\\s+|ja\\s+)?(?:tebya|tebia|tebja|tibya|tya|tja)\\s+(?:o?chen'?\\s+|silno\\s+|tozhe\\s+)*(?:lyublyu|liubliu|lublu|lyublu|ljublju|lublyu|lyu|obozhayu)|(?:ya\\s+|ja\\s+)?(?:lyublyu|liubliu|lublu|lyublu|ljublju|lublyu|lyu|obozhayu)\\s+(?:tebya|tebia|tebja|tibya|tya|tja)"),
    LOVE_RX("ne\\s+(?:lyublyu|liubliu|lublu|lyublu|ljublju|lublyu)|razlyubil[a]?"), 'lat'],
  ['en', LOVE_RX("(?:i'm|i\\s+am|im)\\s+(?:so\\s+)?(?:madly\\s+)?in\\s+love\\s+with\\s+(?:you|u)|i\\s+adore\\s+(?:you|u)|lysm|ilym|ilysfm|ilyy|iloveyou|iloveu|" +
    "i\\s+(?:wuv|lub|lov|lav|lurv)\\s+(?:you|u|yu|ya)|wuv\\s+(?:u|you)|ai\\s+lav\\s+yu|i\\s*<3\\s*(?:u|you)"),
    LOVE_RX("(?:not|never)\\s+(?:been\\s+)?in\\s+love\\s+with\\s+(?:you|u)|(?:don't|dont|do\\s+not)\\s+adore\\s+you"), 'lat'],
  ['de', LOVE_RX('(?:ich\\s+|i\\s+)?lieb(?:e)?\\s+(?:dich|di|dir)|(?:ich\\s+|i\\s+)?hab(?:e)?\\s+(?:dich|di)\\s+(?:so\\s+|sehr\\s+|ganz\\s+|total\\s+|unendlich\\s+|mega\\s+|voll\\s+|auch\\s+)*lieb|' +
    '(?:ich\\s+)?bin\\s+(?:so\\s+)?(?:in\\s+dich\\s+verliebt|verliebt\\s+in\\s+dich)|hdl|hdal|hd(?:g+|sm|m)dl|ild'),
    LOVE_RX('lieb(?:e)?\\s+(?:dich|di)\\s+(?:\\p{L}+\\s+)?nicht|hab(?:e)?\\s+(?:dich|di)\\s+(?:\\p{L}+\\s+)?nicht\\s+(?:mehr\\s+)?lieb|(?:nicht|nie)\\s+(?:mehr\\s+)?(?:in\\s+dich\\s+)?verliebt|nicht\\s+(?:mehr\\s+)?(?:lieb(?:e)?)\\s+dich'), 'lat'],
  ['it', LOVE_RX("ti\\s+amo|t'amo|tiamo|t\\s+amo|ti\\s+voglio\\s+(?:tanto\\s+|così\\s+|cosi\\s+|troppo\\s+|un\\s+mondo\\s+di\\s+)?(?:bene|bn)|ti\\s+adoro|t'adoro|tvb+|tvt+b|tvukdb|" +
    "sono\\s+(?:così\\s+|cosi\\s+)?innamorat[oa]\\s+di\\s+te"),
    LOVE_RX("non\\s+(?:ti\\s+amo|t'amo|tiamo|ti\\s+voglio\\s+(?:più\\s+|piu\\s+)?bene|ti\\s+adoro|sono\\s+(?:più\\s+|piu\\s+)?innamorat[oa]\\s+di\\s+te)"), 'lat'],
  ['es', LOVE_RX('te\\s+(?:quiero|kiero|amo|adoro)|t\\s+amo|tq+m+|tkm+|estoy\\s+enamorad[oa]\\s+de\\s+ti'),
    LOVE_RX('(?:no|ya\\s+no)\\s+te\\s+(?:quiero|kiero|amo|adoro)'), 'lat'],
  ['pt', LOVE_RX('eu\\s+te\\s+amo|amo\\s+(?:você|voce|vc)|te\\s+amo\\s+muito|tbm\\s+te\\s+amo'),
    LOVE_RX('(?:não|nao)\\s+te\\s+amo'), 'lat'],
  ['fr', LOVE_RX("je\\s*t'?aime|j'?\\s*t'?aime|jtm|jtd|je\\s+t'?adore|t'aime\\s+fort|je\\s+te\\s+kiffe|jte\\s+kiffe|je\\s+t'?kiffe|je\\s+suis\\s+amoureu(?:x|se)\\s+de\\s+toi"),
    LOVE_RX("je\\s+(?:ne\\s+)?t'?aime\\s+(?:pas|plus)|je\\s+ne\\s+t'?aime|t'aime\\s+pas"), 'lat'],
  ['tr', LOVE_RX('seni\\s+(?:çok\\s+|cok\\s+)*(?:seviyorum|seviyom|seviyorm|sevyorum|seviorum|sewiyorum|seviyrm)|(?:seviyorum|seviyom|seviyorm)\\s+seni|sni\\s+svyrm|svyrm|' +
    'sana\\s+a[şs][ıi][ğg][ıi]m|a[şs][ıi][ğg][ıi]m\\s+sana'),
    LOVE_RX('(?:seni\\s+)?(?:sevmiyorum|sevmiyom)|artık\\s+sevmiyorum'), 'lat'],
];
// Сокращения-признания, которые засчитываются, только если ими написано всё сообщение (иначе это обычные буквы и числа).
// «ta» (британское «спасибо»), «tq» (малайское «спасибо»), «ss» здесь нет: слишком часто значат другое.
const LOVE_ABBR_SOLO = new Set(words('143 ly lu ily2 tat sçs scs jtm'));
const LOVE_ABBR_LANG = { tat: 'it', 'sçs': 'tr', scs: 'tr', jtm: 'fr' };

const HEARTS = new Set([...'❤💕💖💗💓💞💘💝💙💜🧡💛💚🤍🖤🤎♥💌💟😍🥰😘😻💋']);
const LAUGH_EMOJI = new Set([...'😂🤣😹😆']);

// Ритуалы общения.
const RITUALS = {
  // после «|» — en · de · it · uz (латиница) · uz (кириллица) · es/pt · fr · tr
  'доброе утро': `доброе утро|добрым утром|доброго утра|доброутро|утречк${L}*|с добрым|good morning|gm|mornin'?|guten morgen|moin|` +
    `buongiorno|buon giorno|xayrli tong|xayirli tong|tong muborak|хайрли тонг|хайирли тонг|buenos d[ií]as|bom dia|bonjour|g[üu]nayd[ıi]n`,
  'спокойной ночи': `спокойной ночи|споки|споке|сладких снов|спокинок${L}*|добрых снов|good night|goodnight|gn|night night|nighty night|` +
    `sweet dreams|gute nacht|n8|schlaf gut|schlaf schön|süße träume|buonanotte|buona notte|sogni d'oro|xayrli tun|xayirli tun|` +
    `yaxshi uxla|tinch uxla|хайрли тун|хайирли тун|яхши ухла|тинч ухла|buenas noches|boa noite|bonne nuit|iyi geceler|спи сладко`,
  'скучаю': `скучаю|скучал|скучала|соскучил${L}*|скучаешь|miss you|missing you|miss u|miss ya|vermiss(?:e)? dich|ich vermisse|` +
    `mi manchi|mi manchi tanto|sog'indim|sogindim|sog'inyapman|soginyapman|sog'indingmi|соғиндим|согиндим|соғиняпман|` +
    `te extraño|te echo de menos|saudade${L}*|tu me manques|(?:seni )?özledim|ozledim`,
  'спасибо': `спасибо|спасиб${L}*|спс|благодар${L}*|пасиб${L}*|thanks?|thx|thank you|ty|tysm|danke${L}*|vielen dank|grazie|` +
    `grazie mille|rahmat|raxmat|katta rahmat|tashakkur|рахмат|раҳмат|ташаккур|gracias|obrigad[oa]|merci|te[şs]ekk[üu]r${L}*|sa[ğg] ?ol`,
  'прости': `прости|простите|извини${L}*|извени${L}*|сорри|сори|sorry|sry|apologi${L}*|entschuldig${L}*|tut mir leid|verzeih${L}*|` +
    `scusa${L}*|mi dispiace|kechir${L}*|uzr|кечир${L}*|узр|perd[oó]n|lo siento|desculp${L}*|d[ée]sol[ée]e?|pardon|[öo]z[üu]r dilerim|kusura bakma|виноват${L}*`,
  'целую': `целую|цьом${L}*|чмок${L}*|поцелу${L}*|целовать|kiss${L}*|xoxo|чмоки|küss${L}*|kuss|bussi|bacio|baci|bacion${L}*|` +
    `bacin${L}*|o'paman|opaman|o'pib qoldim|ўпаман|упаман|besos?|beijos?|bisous?|bisou|[öo]p[üu]yorum`,
  'обнимаю': `обнимаю|обнимашк${L}*|обнимаемся|обнять|обниму|hug${L}*|cuddl${L}*|umarm${L}*|drück dich|knuddel${L}*|` +
    `ti abbraccio|abbracci${L}*|quchoqlayman|quchoqlab|bag'rimga bosaman|қучоқлайман|қучоқлаб|abrazo${L}*|abraço${L}*|c[âa]lin${L}*|sar[ıi]l[ıi]yorum`,
};

// Приветствия и согласия — для речевого отпечатка.
const GREETINGS = ['привет', 'приветик', 'приветики', 'прив', 'хай', 'хей', 'хеллоу', 'hello', 'hi', 'hey', 'здравствуй',
  'здорово', 'салют', 'добрый день', 'добрый вечер', 'доброе утро', 'утречко', 'ку', 'йоу', 'алоха',
  'hiya', 'heyy', 'yo', 'sup', 'good morning', 'good evening', 'hallo', 'servus', 'moin', 'guten tag', 'guten abend', 'guten morgen',
  'ciao', 'salve', 'buongiorno', 'buonasera', 'ehi', 'salom', 'assalomu alaykum', 'assalomu aleykum', 'assalom', 'salomlar',
  "qalaysan", 'qalesan', 'qalaysiz', 'салом', 'ассалому алайкум', 'ассалом', 'саломлар', 'қалайсан', 'қалайсиз',
  'hola', 'buenas', 'olá', 'ola', 'oi', 'bonjour', 'salut', 'coucou', 'merhaba', 'selam', 'slm'];
const AGREEMENTS = ['да', 'ага', 'угу', 'ок', 'окей', 'оке', 'хорошо', 'конечно', 'давай', 'согласна', 'согласен',
  'точно', 'ладно', 'лан', 'договорились', 'го', 'идет', 'принято', 'yes', 'yep', 'ok', 'okay', 'sure', 'пойдет', 'норм', 'да-да', 'дада',
  'yeah', 'yup', 'alright', 'fine', 'deal', 'of course', 'ja', 'jo', 'jap', 'klar', 'genau', 'stimmt', 'passt', 'gerne', 'alles klar',
  'sì', 'si', 'certo', 'va bene', "d'accordo", 'perfetto', 'esatto', 'vabbè', 'ha', 'xa', "xo'p", 'xop', 'mayli', "bo'pti", 'bopti',
  'albatta', "to'g'ri", 'togri', 'ҳа', 'ха', 'хўп', 'хоп', 'майли', 'бўпти', 'албатта', 'тўғри', 'claro', 'vale', 'sim', 'oui',
  "d'acc", 'evet', 'tamam', 'olur'];

// Частые ошибки по категориям (эвристика, не полноценная проверка грамматики).
const ERROR_WORDS = {
  'слитно/раздельно': words(`незнаю неочень немогу нехочу небуду непонимаю незнала незнал вообщем вобщем чтоли тоесть всмысле
    вкурсе какбы врятли вродебы впринципе вобщемто ниразу потомучто тожесамое навсякий`),
  'орфография': words(`извени извените извеняюсь зделать зделал зделала зделаю сдесь ихний ихние ихнего ихней ихнюю координально
    будующий будующее агенство расчитывать пожалуста пожалуйсто пожайлуста щастье щастлив щастлива чуствую чуство
    чуствовать здраствуй здраствуйте учавствовать вобще чесно жизненый обезательно обязятельно тожы тожэ
    седня севодня щитаю счетаю прийдти ложить ложу калидор колидор подскользнулся симпотичный разочерована
    прецендент инциндент экспрессо`),
};
const NO_SOFT_SIGN_RE = /^[а-я]{2,}(еш|иш)$/u;
const NO_SOFT_SIGN_OK = new Set(words('малыш финиш фетиш кеш леш шиш кишмиш миш гриш тиш ниш кулиш камыш шалаш ерш карандаш'));
const NO_HYPHEN_RE = /(?<![а-я])(кто|что|как|где|когда|какой|какая|какие|какое|какую|чей|почему|зачем|куда|откуда|сколько|чего|кого) (то|нибудь|либо)(?![а-я])/gu;
const COMMA_CONJ_RE = /(?<=[а-яa-z0-9)])(,?) (чтобы|потому что|который|которая|которое|которые|которого|которой|которых|если|но|хотя|поэтому)(?![а-я])/gu;

// Темы разговоров: начала слов (основы). Сообщение относится к теме, если в нём есть совпадение.
const TOPICS = {
  'Повседневная жизнь': 'просну проснул встал встала спать сплю спишь поспал выспал устал устала домой иду еду пришел пришла погод холодно жарко душ пробк автобус метро такси',
  'Работа': 'работ офис начальн босс проект совещ созвон митинг коллег зарплат дедлайн задач клиент отчет увол собеседов резюме руководител',
  'Учёба': 'учеб универ институт лекци семинар экзамен сесси зачет диплом курсов домашк школ урок препод студент контрольн',
  'Семья': 'мама мамы маме маму мамой папа папы папе папу родител брат сестр бабушк дедушк сын сына сыну дочк дочь семь тетя тети дядя свекров теща внук',
  'Отношения': 'отношени свидани ревн поссор помири вместе свадьб кольц любов годовщин',
  'Еда': 'поесть поедим поел поела ужин обед завтрак пицц суши ролл кофе чай приготов кушать кушал покуш вкусн ресторан кафе продукт голод шаурм бургер',
  'Путешествия': 'отпуск море поездк путешеств билет самолет аэропорт поезд вокзал отел гостиниц чемодан багаж перелет загранпаспорт тур',
  'Покупки': 'купи куплю купил купила покупк заказ озон вайлдберриз маркетплейс магазин скидк корзин посылк примерк шоппинг',
  'Финансы': 'деньг кредит ипотек банк перевед перевел рубл долг оплат налог накоплен бюджет инвест вклад кэшбэк',
  'Здоровье': 'болит болею болела болел врач больниц таблетк температур простуд анализ зуб лекарств аптек кашель насморк поликлиник',
  'Дом и быт': 'убор посуд стирк ремонт квартир ключ мусор пылесос холодильник ванн кухн аренд коммуналк диван',
  'Планы на будущее': 'план мечта мечтаю будущ собираемся планиру выходны когда-нибудь',
  'Технологии': 'телефон ноут компьютер комп айфон прилож интернет вайфай сайт программ баг обновлени зарядк гаджет нейросет',
  'Развлечения': 'фильм сериал кино игр концерт музык песн книг театр выставк нетфликс ютуб тикток аниме вечеринк клуб',
  'Спорт': 'спорт трениров качалк бег бегал пробежк футбол хоккей баскетбол теннис йог фитнес бассейн плаван матч',
  'Питомцы': 'котик котен кошк котя собак песик щен корм ветеринар лоток выгул',
  'Погода': 'погод дожд снег холод жарк жара мороз солнц ветер гроз прогноз',
  'Транспорт и дорога': 'метро автобус такси пробк машин электричк поезд маршрутк самокат парковк доеха',
  'Мода и красота': 'плать одежд кроссовк туфл маникюр стрижк прическ макияж косметик духи шопинг',
  'Праздники': 'праздник рождени днюх новогод подар отмеча вечеринк тусовк корпоратив',
  'Юмор': 'мем шутк прикол смешн угар ржака',
};

// Темы на других языках (начала слов, как выше; без пробелов). en · de · it · uz · uz-кириллица · es/fr/tr.
const TOPICS_INTL = {
  'Повседневная жизнь': `tired sleepy sleeping woke shower commute müde schlafen aufgestanden dusche stanco stanca dormire dormito sveglia doccia
    charchad charchab uxlay uxladim uyg'on uyqu uygon чарчад чарчаб ухлай ухладим уйғон уйқу cansad dormir fatigu yorgun uyudum`,
  'Работа': `work job office boss meeting colleague coworker salary deadline client project interview arbeit büro chef kollege gehalt
    projekt kunde besprechung lavor ufficio  riunion collega stipendi progett cliente colloqui ishda ishga ishdan ishxona ishlay
    ishim ishing ofis boshliq majlis hamkasb maosh oylik loyiha mijoz ишда ишга ишдан ишхона ишлай ишим бошлиқ мажлис ҳамкасб маош
    ойлик лойиҳа мижоз trabaj oficina travail bureau patron  işim toplantı maaş`,
  'Учёба': `school study studying exam lecture university college homework teacher classes schule studium prüfung klausur vorlesung
    hausaufgab lehrer scuola studi universit esame lezion compit professor maktab universitet imtihon darsga darsda darsim talaba
    o'qituvchi o'qish oqish institut мактаб университет имтиҳон дарсга дарсда талаба ўқитувчи ўқиш escuela examen école examen okul sınav ders`,
  'Семья': `mom mum mother dad father parents brother sister grandma grandpa daughter family aunt uncle mama papa mutter vater eltern
    bruder schwester oma opa sohn tochter familie tante onkel mamma papà genitori fratell sorell nonna nonno figli famiglia zia
    onam onang onasi dadam dadang otam otang opam akam akang ukam ukang singlim buvim bobom oila o'g'lim qizim xolam tog'am
    онам онанг дадам дадангиз отам опам акам укам синглим бувим бобом оила ўғлим қизим холам тоғам madre padre hermano hermana
    famille maman frère soeur annem babam kardeş aile`,
  'Отношения': `relationship dating jealous wedding anniversary together breakup girlfriend boyfriend beziehung eifersücht hochzeit
    jahrestag zusammen freundin relazion appuntament gelos matrimoni anniversari insieme fidanzat munosabat uchrashuv rashk
    to'yimiz to'yga nikoh uzuk birga муносабат учрашув рашк тўйимиз тўйга никоҳ узук бирга relación novi boda mariage ensemble ilişki düğün`,
  'Еда': `food eating dinner lunch breakfast pizza sushi coffee cook restaurant hungry burger essen frühstück mittagessen abendessen
    kaffee kochen hunger mangia pranzo cena colazion pizz caffè caffe cucin ristorant ovqat tushlik kechki nonushta choy qahva palov
    somsa lag'mon restoran ochqoldim овқат тушлик нонушта чой қаҳва палов сомса лағмон ресторан comida cenar desayun manger dîner
    déjeuner yemek kahvaltı`,
  'Путешествия': `travel trip vacation holiday flight airport hotel ticket luggage passport beach reise urlaub flug flughafen koffer strand
    viaggi vacanz volo aeroporto albergo biglietto valigia spiaggia sayohat ta'til parvoz aeroport mehmonxona chipta samolyot
    dengiz саёҳат таътил парвоз аэропорт меҳмонхона чипта самолёт денгиз viaje vacaciones playa voyage vacances plage tatil seyahat`,
  'Покупки': `buying bought shopping order amazon store discount package delivery kaufen gekauft bestell einkauf rabatt paket lieferung
    compra comprat ordinat negozio sconto pacco consegna sotib xarid buyurtma do'kon dokon chegirma bozor сотиб харид буюртма дўкон
    чегирма бозор tienda achet magasin alışveriş sipariş`,
  'Финансы': `money bank loan rent salary payment paid debt taxes budget invest dollar euro geld kredit miete bezahl schulden steuer
    soldi banca prestito mutuo affitto pagare pagato debito tasse pulim pulni pulga qarz to'lov tolov soliq dollar karta пулим пулни
    пулга қарз тўлов солиқ доллар карта dinero argent banque  borç`,
  'Здоровье': `sick doctor hospital pill fever headache medicine pharmacy krank arzt krankenhaus tablette fieber erkält kopfschmerz
    medikament apotheke malat dottor medico ospedal febbre raffreddor farmacia medicin kasal shifokor vrach kasalxona dori isitma
    og'riyapti dorixona касал шифокор врач касалхона дори иситма оғрияпти дорихона enferm médico malade médecin  doktor hastane`,
  'Дом и быт': `cleaning dishes laundry repair apartment keys trash putzen aufräumen wäsche wohnung schlüssel müll reparatur pulizi
    piatti bucato appartamento chiavi spazzatura uyda uyga uydan uyim tozala   ta'mir kvartira kalit axlat уйда уйга уйдан
    уйим тозала таъмир квартира калит ахлат limpi apartamento ménage appartement temizlik`,
  'Планы на будущее': `plans future dream someday weekend zukunft traum wochenende irgendwann futuro sogno reja rejam kelajak orzu
    режа келажак орзу sueño avenir rêve gelecek hayal`,
  'Технологии': `phone laptop computer internet wifi website update charger iphone android chatgpt handy wlan telefono cellulare
    portatile telefon noutbuk kompyuter ilova internet telegram телефон ноутбук компьютер илова ordinateur bilgisayar`,
  'Развлечения': `movie series netflix youtube tiktok games concert music song book party anime serie spiel konzert musik lied buch
    gioc concerto musica canzon libro festa kino serial o'yin konsert musiqa qo'shiq kitob ziyofat кино сериал ўйин концерт мусиқа
    қўшиқ китоб película música canción película musique chanson livre dizi şarkı`,
  'Спорт': `gym workout training running football soccer basketball tennis yoga match fitness fußball laufen palestra allenamento
    calcio partita mashg'ulot zalga futbol yugur машғулот залга футбол югур gimnasio fútbol entrenamiento  antrenman maç`,
  'Питомцы': `kitten kitty puppy doggo vet katze  welpe tierarzt gatto gattin cane cagnolin veterinari mushuk kuchuk мушук кучук
    perro gato chien  kedi köpek`,
  'Погода': `weather rain raining snow cold sunny windy storm forecast wetter regen schnee kalt heiß sonnig gewitter pioggia piove
    neve freddo caldo vento temporale ob-havo obhavo yomg'ir sovuq issiq shamol об-ҳаво ёмғир совуқ иссиқ шамол lluvia frío
    pluie froid hava yağmur soğuk`,
  'Транспорт и дорога': `driving train subway metro taxi traffic parking uber autobahn fahr zug bahn stau parken macchina treno
    autobus traffico parcheggi mashina avtobus taksi poyezd tirbandlik машина автобус такси поезд тирбандлик coche tren voiture
    araba otobüs trafik`,
  'Мода и красота': `dress clothes shoes sneakers makeup haircut nails perfume outfit kleid klamotten schuhe friseur nägel parfüm
    vestit scarpe trucco capelli unghie profumo ko'ylak kiyim poyabzal krossovka pardoz sochim manikyur atir кўйлак кийим пойабзал
    пардоз сочим атир vestido ropa robe vêtements elbise`,
  'Праздники': `birthday christmas newyear gift present celebrat holiday geburtstag weihnacht silvester neujahr geschenk feier
    compleanno natale capodanno regal festeggi tug'ilgan bayram yangiyil sovg'a navro'z туғилган байрам совға наврўз cumpleaños
    navidad anniversaire noël doğum bayram hediye`,
  'Юмор': `meme joke funny hilarious witz lustig scherzo battuta divertente hazil kulgili мем ҳазил кулгили chiste broma blague drôle
    şaka komik`,
};
for (const [k, v] of Object.entries(TOPICS_INTL)) TOPICS[k] += ' ' + v;

// Эмоции — явные речевые маркеры (не диагноз и не оценка чувств).
const EMOTIONS = {
  'радость': { re: `рад|рада|ура|класс|классно|супер|круто|кайф${L}*|счастлив${L}*|восторг${L}*|отлично|прекрасно`, emoji: '😊😁😄😃🥳🎉☺🙂' },
  'любовь': { re: `люблю|любим${L}*|любов${L}*|влюбл${L}*`, emoji: '❤💕💖💗💓💞💘💝😍' },
  'нежность': { re: `обнимаю|целую|нежн${L}*|ласк${L}*|мур+|котик${L}*|зайк${L}*|солныш${L}*|малыш${L}*`, emoji: '🥰😘🤗😻' },
  'поддержка': { re: `держись|справишься|все будет хорошо|я рядом|горжусь|верю в тебя|не переживай|не волнуйся|ты молодец|молодец`, emoji: '💪🫂' },
  'благодарность': { re: `спасибо|спасиб${L}*|благодар${L}*|спс|thanks?`, emoji: '🙏' },
  'удивление': { re: `ого|вау|ничего себе|офиге${L}*|неужели|да ладно|wow|omg`, emoji: '😮😲😱🤯😯' },
  'восхищение': { re: `шикарн${L}*|великолеп${L}*|восхит${L}*|красив${L}*|офигенн${L}*|потрясающ${L}*|обалденн${L}*`, emoji: '🔥🤩✨' },
  'грусть': { re: `грустн${L}*|грущу|печаль${L}*|плачу|жаль|тоскл${L}*|обидно|расстро${L}*`, emoji: '😢😭😔😞🥺💔' },
  'раздражение': { re: `бесит|бесишь|раздража${L}*|задолбал${L}*|достал${L}*|надоел${L}*|ужас|отстой`, emoji: '😡😤🙄😠🤬' },
  'извинения': { re: `прости|простите|извини${L}*|сорри|сори|sorry|виноват${L}*`, emoji: '' },
  'юмор': { re: '', emoji: '😂🤣😹😆' }, // плюс «ахах»-токены
};
// Эмоции на других языках: en · de · it · uz · uz-кириллица · es/fr/tr.
const EMOTIONS_INTL = {
  'радость': `happy|glad|yay|great|awesome|amazing|so cool|froh|glücklich|freu${L}*|toll|klasse|geil|felice|content[oa]|evviva|` +
    `fantastic[oa]|xursand${L}*|baxtli|zo'r|ajoyib|хурсанд${L}*|бахтли|зўр|ажойиб|feliz|genial|heureu(?:x|se)|mutlu${L}*|harika`,
  'любовь': `love|loving|in love|liebe|verliebt|amore|innamorat${L}*|sevaman|sevgi${L}*|севаман|севги${L}*|te quiero|te amo|amor|` +
    `je t'aime|amour|seviyorum|aşk${L}*`,
  'нежность': `hugs?|kiss${L}*|cuddl${L}*|xoxo|umarm${L}*|kuss|küss${L}*|kuschel${L}*|schatz${L}*|abbracci${L}*|bacio|baci|coccol${L}*|` +
    `tesoro|o'paman|quchoqla${L}*|jonim|ўпаман|қучоқла${L}*|жоним|abrazo${L}*|beso${L}*|c[âa]lin${L}*|bisou${L}*|canım|canim`,
  'поддержка': `you got this|you can do it|i'm here for you|proud of you|don't worry|everything will be (?:ok|okay|fine|alright)|` +
    `hang in there|du schaffst das|ich bin für dich da|ich bin stolz auf dich|mach dir keine sorgen|alles wird gut|ce la farai|` +
    `ce la fai|sono qui per te|sono fier[oa] di te|non preoccuparti|andrà tutto bene|uddalaysan|uddalaysiz|xavotir olma|` +
    `hammasi yaxshi bo'ladi|yoningdaman|faxrlanaman|уддалайсан|хавотир олма|ҳаммаси яхши бўлади|ёнингдаман|фахрланаман|` +
    `todo va a estar bien|no te preocupes|tout va bien se passer|ne t'inquiète pas|merak etme|her şey yoluna girecek`,
  'благодарность': `thanks?|thank you|thx|ty|danke${L}*|grazie|rahmat|raxmat|рахмат|раҳмат|tashakkur|ташаккур|gracias|merci|` +
    `obrigad[oa]|te[şs]ekk[üu]r${L}*`,
  'удивление': `wow|omg|oh my god|no way|whoa|krass|wahnsinn|boah|davvero|caspita|accidenti|mamma mia|nahotki|rostdanmi|qoyil|` +
    `наҳотки|ростданми|қойил|en serio|madre m[ií]a|incroyable|vay be|cidden`,
  'восхищение': `beautiful|gorgeous|stunning|wonderful|incredible|perfect|wunderschön|wunderbar|großartig|fantastisch|hübsch|` +
    `bellissim${L}*|stupend${L}*|meraviglios${L}*|splendid${L}*|chiroyli|go'zal|чиройли|гўзал|precios[oa]|hermos[oa]|` +
    `magnifique|superbe|güzel|muhteşem`,
  'грусть': `sad|crying|unhappy|depressed|heartbroken|traurig|wein(?:e|en)|schade|leider|triste|piango|peccato|purtroppo|` +
    `xafa${L}*|yig'la${L}*|afsus|хафа${L}*|йиғла${L}*|афсус|llorando|üzgün${L}*|üzüldüm`,
  'раздражение': `annoying|annoyed|hate|wtf|ugh|pissed|angry|nervt|nervig|genervt|scheiße|scheisse|verdammt|che palle|uffa|` +
    `che schifo|jahl${L}*|asabim${L}*|bezor${L}*|жаҳл${L}*|асабим${L}*|безор${L}*|me molesta|ça m'énerve|sinir${L}*`,
  'извинения': `sorry|sry|apologi${L}*|entschuldig${L}*|tut mir leid|verzeih${L}*|scusa${L}*|mi dispiace|kechir${L}*|uzr|кечир${L}*|узр|` +
    `perd[oó]n|lo siento|d[ée]sol[ée]e?|[öo]z[üu]r`,
};
for (const [k, v] of Object.entries(EMOTIONS_INTL)) EMOTIONS[k].re += '|' + v;
const EMOTION_COLORS = { 'радость': '#FFD23F', 'любовь': '#E0245E', 'нежность': '#FF9EC1', 'поддержка': '#2BB673',
  'благодарность': '#7BC8F6', 'удивление': '#9B5DE5', 'восхищение': '#FF7A00', 'грусть': '#4C6EF5', 'раздражение': '#8B1E3F',
  'извинения': '#A0A0A0', 'юмор': '#DFFF45' };

// Чувствительное содержимое: такие сообщения не попадают в цитаты, воспоминания и викторину.
const SENSITIVE_RE = /(\+?\d[\d\s\-()]{8,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(https?:\/\/|www\.)|(\d{4,})|(?<![а-яё])(парол|пин-?код|код из смс|логин|паспорт|снилс|инн |адрес|улиц|ул\.|проспект|подъезд|домофон|квартир[аы] \d|кв\.? ?\d|cvv|реквизит)|(?<![\p{L}])(password|passwort|kennwort|parol|пароль|pin ?code|pin-?kod|login|passport|reisepass|passaporto|pasport|адрес|address|adresse|indirizzo|manzil|манзил|street|straße|strasse|ko'cha|кўча|iban|codice fiscale|steuer-?id|card number|kartaning raqami|verification code|bestätigungscode|codice di verifica|tasdiqlash kodi|тасдиқлаш коди|contraseña|mot de passe|şifre)/iu;

// Частотный словарь русского языка (топ-12 000 слов, FrequencyWords, MIT) подставляется при сборке.
const RU_FREQ_TEXT = typeof __RU_FREQ__ === 'string' ? __RU_FREQ__ : '';
