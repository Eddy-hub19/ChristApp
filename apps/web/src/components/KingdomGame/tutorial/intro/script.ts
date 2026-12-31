import type { Text } from "../types";

const L = (ru: string, ua: string, en: string): Text => ({ ru, ua, en });

export type BeatId = "sail" | "land" | "elder" | "move" | "gather" | "bag" | "build" | "sword" | "buttons" | "go";

export interface Beat {
  id: BeatId;
  /** Длительность, мс; 0 - ждём кнопку. */
  ms: number;
  /** Сколько длится сценка до того, как зазвучит реплика и появится субтитр, мс. */
  lead?: number;
  /** Кто говорит: рассказчик (без имени) или дед. */
  elder: boolean;
  text: Text;
  touchText?: Text;
  keysText?: Text;
  padText?: Text;
}

/** Вводный ролик: приплытие, знакомство с дедом, управление. Дальше - «Глава 0» на деле. */
export const BEATS: readonly Beat[] = [
  { id: "sail", ms: 7500, elder: false, text: L("Далеко за морем маленькие овечки искали новый дом…", "Далеко за морем… маленькі овечки шукали новий дім…", "Far across the sea… a little flock of sheep was searching for a new home…") },
  { id: "land", ms: 10000, elder: false, text: L("И вот однажды на горизонте показался остров, которому суждено было стать их новым домом.", "І ось одного дня на обрії з’явився острів, якому судилося стати їхнім новим домом.", "Then, one day, an island appeared on the horizon… an island that was destined to become their new home.") },
  { id: "elder", ms: 5000, lead: 7000, elder: true, text: L("Ме-е-е! А вот и гости! Добро пожаловать, малыши! Ну что, давайте я покажу вам, как здесь всё устроено.", "Ме-е! Ласкаво просимо, малята. Я покажу, як тут жити.", "Baa! Welcome, little ones. I will show you how to live here.") },
  {
    id: "move", ms: 7000, elder: true,
    text: L("Ну-с, начнём с самого простого. Попробуйте немного пройтись. Не бойтесь, здесь можно гулять совершенно спокойно.", "Спершу навчимося ходити.", "First, let's learn to walk."),
    keysText: L("Ходи клавишами: {move}.", "Ходи клавішами: {move}.", "Walk with {move}."),
    touchText: L("Веди пальцем по экрану, как джойстиком, - и овечка пойдёт.", "Веди пальцем по екрану, як джойстиком, - і овечка піде.", "Drag your finger on the screen like a joystick and your sheep walks."),
    padText: L("Ходи левым стиком.", "Ходи лівим стіком.", "Walk with the left stick."),
  },
  { id: "gather", ms: 9000, elder: true, text: L("Видите это дерево? Подойдите поближе, и сможете добыть немного древесины. С камнями всё так же. А всё, что соберёте, окажется в вашем рюкзаке.", "Підійди до дерева чи каменя: здобич піде сама й потрапить у рюкзак.", "Walk up to a tree or a rock: you gather it and it goes into your backpack.") },
  { id: "bag", ms: 8500, elder: true, text: L("А вот и ваш рюкзачок! Здесь хранится всё, что вы собрали. Только не набивайте его доверху, малыши. Лишние припасы лучше отнести на склад.", "У рюкзаку видно все, що ти несеш. Місця в ньому небагато, тож здавай зайве на склад.", "The backpack shows what you carry. Space is limited, so drop things at the storage.") },
  { id: "build", ms: 8000, elder: true, text: L("Ну что, пора обзавестись собственным домиком! Принесите сюда немного ресурсов, и увидите, как вырастут стены, а за ними и крыша. Вот так, малыши, с одного маленького дома и начинается целое королевство!", "Принеси ресурси на майданчик - і виросте дім. Так росте королівство.", "Bring resources to a plot and a house grows. That is how a kingdom grows.") },
  {
    id: "sword", ms: 6500, elder: true,
    text: L("Но будьте начеку, малыши. В здешних лесах водятся волки! Вот вам меч. Научитесь им пользоваться, чтобы защитить себя и своих друзей. А для начала потренируйтесь на этом чучеле.", "Від вовків урятує меч: дістань його та змахни ним.", "A sword keeps wolves away: draw it and swing."),
    keysText: L("Меч: {weapon} - достать, {attack} - ударить.", "Меч: {weapon} - дістати, {attack} - вдарити.", "Sword: {weapon} to draw, {attack} to strike."),
    padText: L("Меч: {sword} - достать, {attack} - ударить.", "Меч: {sword} - дістати, {attack} - вдарити.", "Sword: {sword} to draw, {attack} to strike."),
    touchText: L("Кнопка с мечами справа: первое нажатие достаёт меч, дальше - удар.", "Кнопка з мечами праворуч: перше натискання дістає меч, далі - удар.", "The swords button on the right: the first tap draws the sword, then it strikes."),
  },
  { id: "buttons", ms: 10000, elder: true, text: L("А теперь взгляните на эти кнопочки. У каждой своё предназначение. Не переживайте, если сразу всё не запомните. Немного практики, и сами станете настоящими мастерами!", "А ось твої кнопки. Запам'ятай їх - вони знадобляться в дорозі.", "And these are your buttons. Remember them, you will need them on the way.") },
  { id: "go", ms: 0, elder: true, text: L("Ну-с, малыши, теперь ваша очередь! Пора применить всё, чему я вас научил. Не бойтесь ошибаться, ведь даже самые великие королевства начинались с малого. А я буду рядом, если понадобится помощь. Ну что, вперёд, мои маленькие герои!", "Тепер спробуй на ділі. Я буду поруч.", "Now try it yourself. I will be right beside you.") },
];

export const BUTTONS: readonly { icon: "bag" | "shop" | "chat" | "learn" | "book"; name: Text; about: Text }[] = [
  { icon: "bag", name: L("Рюкзак", "Рюкзак", "Backpack"), about: L("что ты несёшь", "що ти несеш", "what you carry") },
  { icon: "shop", name: L("Магазин", "Крамниця", "Shop"), about: L("наряды и помощники", "убрання та помічники", "outfits and helpers") },
  { icon: "chat", name: L("Чат", "Чат", "Chat"), about: L("разговор с напарником", "розмова з напарником", "talk to your partner") },
  { icon: "learn", name: L("Обучение", "Навчання", "Tutorials"), about: L("повторить любой урок", "повторити будь-який урок", "replay any lesson") },
  { icon: "book", name: L("Главы", "Глави", "Chapters"), about: L("карта твоего пути", "мапа твого шляху", "the map of your journey") },
];

export const INTRO_UI = {
  skip: L("Пропустить вступление", "Пропустити вступ", "Skip intro"),
  next: L("Далее", "Далі", "Next"),
  start: L("Начать урок", "Почати урок", "Start the lesson"),
  play: L("Играть", "Грати", "Play"),
  close: L("Закрыть", "Закрити", "Close"),
  watch: L("Смотреть вступление", "Дивитися вступ", "Watch the intro"),
  label: L("Вступление", "Вступ", "Introduction"),
};
