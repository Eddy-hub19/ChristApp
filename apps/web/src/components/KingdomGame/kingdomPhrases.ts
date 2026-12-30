/**
 * Быстрое общение: готовые фразы по темам и конструктор предложений.
 * Склонения заданы формами слов, а не склейкой названий, чтобы фраза получалась грамотной.
 */
export type TalkLang = "ru" | "ua" | "en";
type Text = Record<TalkLang, string>;
const x = (ru: string, ua: string, en: string): Text => ({ ru, ua, en });

export const CATEGORIES: { id: string; title: Text; phrases: Text[] }[] = [
  {
    id: "res",
    title: x("Ресурсы", "Ресурси", "Resources"),
    phrases: [
      x("Нужно дерево", "Потрібне дерево", "We need wood"),
      x("Нужен камень", "Потрібен камінь", "We need stone"),
      x("Нужно железо", "Потрібне залізо", "We need iron"),
      x("Нужна еда", "Потрібна їжа", "We need food"),
      x("Ресурсы на складе", "Ресурси на складі", "Resources are in storage"),
      x("Рюкзак полон", "Наплічник повний", "My backpack is full"),
      x("Склад полон", "Склад повний", "Storage is full"),
      x("Забери со склада", "Забери зі складу", "Take it from storage"),
      x("У меня есть, сейчас принесу", "У мене є, зараз принесу", "I have it, bringing it now"),
    ],
  },
  {
    id: "act",
    title: x("Действия", "Дії", "Actions"),
    phrases: [
      x("Иди за мной", "Іди за мною", "Follow me"),
      x("Иди ко мне", "Іди до мене", "Come to me"),
      x("Подожди", "Зачекай", "Wait"),
      x("Стой здесь", "Стій тут", "Stay here"),
      x("Начинаем", "Починаємо", "Let's start"),
      x("Я сделаю", "Я зроблю", "I'll do it"),
      x("Сделай ты", "Зроби ти", "You do it"),
      x("Готово!", "Готово!", "Done!"),
      x("Возвращаюсь", "Повертаюся", "I'm heading back"),
    ],
  },
  {
    id: "build",
    title: x("Строительство", "Будівництво", "Building"),
    phrases: [
      x("Давай строить", "Давай будувати", "Let's build"),
      x("Неси материалы на стройку", "Неси матеріали на будову", "Bring materials to the site"),
      x("Для стройки не хватает ресурсов", "Для будови бракує ресурсів", "Not enough resources to build"),
      x("Всё есть, можно достраивать", "Все є, можна добудовувати", "We have everything, finish it"),
      x("Сначала склад", "Спочатку склад", "Storage first"),
      x("Нужен ремонт", "Потрібен ремонт", "It needs repair"),
      x("Здание готово", "Будівля готова", "The building is ready"),
      x("Какое здание строим?", "Яку будівлю будуємо?", "Which building are we making?"),
    ],
  },
  {
    id: "fight",
    title: x("Сражение", "Бій", "Combat"),
    phrases: [
      x("Волки!", "Вовки!", "Wolves!"),
      x("Защищай меня", "Захищай мене", "Cover me"),
      x("Атакуем вместе", "Атакуємо разом", "Attack together"),
      x("Отступаем!", "Відступаємо!", "Fall back!"),
      x("Осторожно!", "Обережно!", "Watch out!"),
      x("Берегись орла!", "Стережися орла!", "Watch out for the eagle!"),
      x("Мало здоровья", "Мало здоров'я", "Low health"),
      x("Победа!", "Перемога!", "We won!"),
    ],
  },
  {
    id: "explore",
    title: x("Исследование", "Дослідження", "Exploring"),
    phrases: [
      x("Пойдём дальше", "Ходімо далі", "Let's go further"),
      x("Я что-то нашёл", "Я щось знайшов", "I found something"),
      x("Здесь сундук", "Тут скриня", "There's a chest here"),
      x("Смотри на карту", "Дивись на карту", "Check the map"),
      x("Плывём на другой остров", "Пливемо на інший острів", "Let's sail to another island"),
      x("Садись на корабль", "Сідай на корабель", "Board the ship"),
      x("Здесь опасно", "Тут небезпечно", "It's dangerous here"),
      x("Возвращаемся домой", "Повертаємося додому", "Let's go home"),
    ],
  },
  {
    id: "help",
    title: x("Помощь", "Допомога", "Help"),
    phrases: [
      x("Нужна помощь", "Потрібна допомога", "I need help"),
      x("Помоги мне", "Допоможи мені", "Help me"),
      x("Спаси меня!", "Врятуй мене!", "Save me!"),
      x("Вылечи меня", "Вилікуй мене", "Heal me"),
      x("Уже бегу!", "Вже біжу!", "On my way!"),
      x("Я рядом", "Я поруч", "I'm close"),
      x("Что мне делать?", "Що мені робити?", "What should I do?"),
      x("Покажи, где это", "Покажи, де це", "Show me where"),
    ],
  },
  {
    id: "social",
    title: x("Общение", "Спілкування", "Social"),
    phrases: [
      x("Привет!", "Привіт!", "Hi!"),
      x("Спасибо", "Дякую", "Thanks"),
      x("Пожалуйста", "Будь ласка", "You're welcome"),
      x("Да", "Так", "Yes"),
      x("Нет", "Ні", "No"),
      x("Хорошо", "Добре", "Okay"),
      x("Молодец!", "Молодець!", "Well done!"),
      x("Извини", "Вибач", "Sorry"),
      x("Мне пора, пока!", "Мені час, бувай!", "Gotta go, bye!"),
    ],
  },
];

/** m, f, n - род; p - множественное число. */
type Gender = "m" | "f" | "n" | "p";
interface Res {
  id: string;
  /** Название само по себе, без числа. */
  name: { ru: [string, Gender]; ua: [string, Gender]; en: string };
  /** Формы после числа: 1 / 2–4 / 5+; для English - one / many. */
  count: { ru: [string, string, string, Gender]; ua: [string, string, string, Gender]; en: [string, string] };
  /** «Добывать что?» - только то, что добывают. */
  gather?: Text;
}

export const RESOURCES: Res[] = [
  { id: "w", name: { ru: ["дерево", "n"], ua: ["дерево", "n"], en: "wood" }, count: { ru: ["единица дерева", "единицы дерева", "единиц дерева", "f"], ua: ["одиниця дерева", "одиниці дерева", "одиниць дерева", "f"], en: ["unit of wood", "units of wood"] }, gather: x("дерево", "дерево", "wood") },
  { id: "s", name: { ru: ["камень", "m"], ua: ["камінь", "m"], en: "stone" }, count: { ru: ["камень", "камня", "камней", "m"], ua: ["камінь", "камені", "каменів", "m"], en: ["stone", "stones"] }, gather: x("камень", "камінь", "stone") },
  { id: "i", name: { ru: ["железо", "n"], ua: ["залізо", "n"], en: "iron" }, count: { ru: ["кусок железа", "куска железа", "кусков железа", "m"], ua: ["шматок заліза", "шматки заліза", "шматків заліза", "m"], en: ["piece of iron", "pieces of iron"] }, gather: x("железо", "залізо", "iron") },
  { id: "f", name: { ru: ["пшеница", "f"], ua: ["пшениця", "f"], en: "wheat" }, count: { ru: ["сноп пшеницы", "снопа пшеницы", "снопов пшеницы", "m"], ua: ["сніп пшениці", "снопи пшениці", "снопів пшениці", "m"], en: ["sheaf of wheat", "sheaves of wheat"] }, gather: x("пшеницу", "пшеницю", "wheat") },
  { id: "b", name: { ru: ["ягоды", "p"], ua: ["ягоди", "p"], en: "berries" }, count: { ru: ["ягода", "ягоды", "ягод", "f"], ua: ["ягода", "ягоди", "ягід", "f"], en: ["berry", "berries"] }, gather: x("ягоды", "ягоди", "berries") },
  { id: "r", name: { ru: ["хлеб", "m"], ua: ["хліб", "m"], en: "bread" }, count: { ru: ["буханка хлеба", "буханки хлеба", "буханок хлеба", "f"], ua: ["буханець хліба", "буханці хліба", "буханців хліба", "m"], en: ["loaf of bread", "loaves of bread"] } },
  { id: "P", name: { ru: ["доски", "p"], ua: ["дошки", "p"], en: "planks" }, count: { ru: ["доска", "доски", "досок", "f"], ua: ["дошка", "дошки", "дощок", "f"], en: ["plank", "planks"] } },
  { id: "l", name: { ru: ["шерсть", "f"], ua: ["вовна", "f"], en: "wool" }, count: { ru: ["моток шерсти", "мотка шерсти", "мотков шерсти", "m"], ua: ["моток вовни", "мотки вовни", "мотків вовни", "m"], en: ["ball of wool", "balls of wool"] } },
];

/** Постройка: «возле чего» и «что построить». */
interface Place {
  id: string;
  near: Text;
  what: Text;
}
const place = (id: string, near: Text, what: Text): Place => ({ id, near, what });

export const PLACES: Place[] = [
  place("house", x("дома", "будинку", "house"), x("дом", "будинок", "house")),
  place("storage", x("склада", "складу", "storage"), x("склад", "склад", "storage")),
  place("sawmill", x("лесопилки", "лісопилки", "sawmill"), x("лесопилку", "лісопилку", "sawmill")),
  place("farm", x("фермы", "ферми", "farm"), x("ферму", "ферму", "farm")),
  place("bakery", x("пекарни", "пекарні", "bakery"), x("пекарню", "пекарню", "bakery")),
  place("forge", x("кузницы", "кузні", "forge"), x("кузницу", "кузню", "forge")),
  place("tower", x("сторожевой башни", "сторожової вежі", "watchtower"), x("сторожевую башню", "сторожову вежу", "watchtower")),
  place("castle", x("замка", "замку", "castle"), x("замок", "замок", "castle")),
  place("market", x("рынка", "ринку", "market"), x("рынок", "ринок", "market")),
  place("dock", x("причала", "причалу", "dock"), x("причал", "причал", "dock")),
  place("well", x("колодца", "колодязя", "well"), x("колодец", "колодязь", "well")),
  place("garden", x("огорода", "городу", "garden"), x("огород", "город", "garden")),
];

export interface Choice {
  id: string;
  label: Text;
}

/** «Давай + действие + объект»: у каждого действия свои объекты в нужной форме. */
export const ACTIONS: (Choice & { objects: Choice[] })[] = [
  { id: "build", label: x("построим", "збудуємо", "build"), objects: PLACES.map((p) => ({ id: p.id, label: p.what })) },
  { id: "get", label: x("добудем", "добудемо", "gather"), objects: RESOURCES.filter((r) => r.gather).map((r) => ({ id: r.id, label: r.gather! })) },
  {
    id: "beat",
    label: x("победим", "переможемо", "defeat"),
    objects: [
      { id: "wolves", label: x("волков", "вовків", "the wolves") },
      { id: "boss", label: x("босса", "боса", "the boss") },
    ],
  },
  {
    id: "look",
    label: x("исследуем", "дослідимо", "explore"),
    objects: [
      { id: "isle", label: x("остров", "острів", "the island") },
      { id: "cave", label: x("пещеру", "печеру", "the cave") },
      { id: "ruins", label: x("руины", "руїни", "the ruins") },
    ],
  },
];

export type Template = "need" | "lets" | "meet" | "gather";
export const TEMPLATES: { id: Template; label: Text }[] = [
  { id: "need", label: x("Мне нужно…", "Мені потрібно…", "I need…") },
  { id: "lets", label: x("Давай…", "Давай…", "Let's…") },
  { id: "meet", label: x("Встретимся возле…", "Зустрінемося біля…", "Meet me by…") },
  { id: "gather", label: x("Я пойду добывать…", "Я піду добувати…", "I'll go gather…") },
];

/** 0 - без числа. */
export const COUNTS = [0, 1, 2, 3, 5, 10, 20, 25, 50, 100];

/** Номер формы после числа в русском и украинском: 0 - «1, 21», 1 - «2–4», 2 - остальные. */
export function plural(n: number): 0 | 1 | 2 {
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return 0;
  return ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? 1 : 2;
}

const NEED = { ru: { m: "нужен", f: "нужна", n: "нужно", p: "нужны" }, ua: { m: "потрібен", f: "потрібна", n: "потрібно", p: "потрібні" } };

export function needSentence(lang: TalkLang, resId: string, n: number): string {
  const res = RESOURCES.find((r) => r.id === resId) ?? RESOURCES[0];
  if (lang === "en") return n ? `I need ${n} ${res.count.en[n === 1 ? 0 : 1]}` : `I need ${res.name.en}`;
  const lead = lang === "ru" ? "Мне" : "Мені";
  if (!n) return `${lead} ${NEED[lang][res.name[lang][1]]} ${res.name[lang][0]}`;
  const form = plural(n);
  const [one, few, many, gender] = res.count[lang];
  // согласуется только «одна штука»; после остальных чисел глагольная часть не меняется
  const verb = NEED[lang][form === 0 ? gender : "n"];
  return `${lead} ${verb} ${n} ${[one, few, many][form]}`;
}

export function letsSentence(lang: TalkLang, actionId: string, objectId: string): string {
  const action = ACTIONS.find((a) => a.id === actionId) ?? ACTIONS[0];
  const object = action.objects.find((o) => o.id === objectId) ?? action.objects[0];
  if (lang === "en") return `Let's ${action.label.en} ${action.id === "build" ? "the " : ""}${object.label.en}`;
  return `Давай ${action.label[lang]} ${object.label[lang]}`;
}

export function meetSentence(lang: TalkLang, placeId: string): string {
  const at = PLACES.find((p) => p.id === placeId) ?? PLACES[0];
  if (lang === "en") return `Let's meet by the ${at.near.en}`;
  return lang === "ru" ? `Встретимся возле ${at.near.ru}` : `Зустрінемося біля ${at.near.ua}`;
}

export function gatherSentence(lang: TalkLang, resId: string): string {
  const res = RESOURCES.find((r) => r.id === resId && r.gather) ?? RESOURCES[0];
  if (lang === "en") return `I'll go gather ${res.gather!.en}`;
  return lang === "ru" ? `Я пойду добывать ${res.gather!.ru}` : `Я піду добувати ${res.gather!.ua}`;
}
