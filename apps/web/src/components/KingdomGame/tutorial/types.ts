export type Lang = "ru" | "ua" | "en";
export type Text = Record<Lang, string>;

export type Category = "start" | "kingdom" | "character" | "combat" | "world" | "sea" | "survival";
export type Mentor = "elder" | "bosun" | "parrot";

/** Куда показывают стрелка и пунктирный контур: объект в мире или кнопка интерфейса (`data-tut`). */
export type Target =
  | { kind: "node"; node: "tree" | "rock" | "ore" }
  | { kind: "site"; site: number }
  | { kind: "ui"; key: string; site?: number }
  | { kind: "wolf" }
  | { kind: "partner" }
  | { kind: "boat" }
  | { kind: "helm" };

/** Факты об игре на этот тик: только то, по чему открываются туториалы и засчитываются шаги. */
export interface Facts {
  chapter: number;
  coop: boolean;
  partner: boolean;
  touch: boolean;
  x: number;
  y: number;
  hp: number;
  /** Рюкзак: код ресурса -> сколько. */
  bag: Record<string, number>;
  carried: number;
  cap: number;
  stored: number;
  /** Построенные площадки (id) и их уровни. */
  built: Set<number>;
  /** Чего ещё не хватает первым стройкам: площадка -> коды ресурсов. */
  lacks: Record<number, string[]>;
  levels: Record<number, number>;
  /** Открытые окна интерфейса. */
  panel: number | null;
  bagOpen: boolean;
  shopOpen: boolean;
  mapOpen: boolean;
  chatOpen: boolean;
  /** Открыт справочник уроков. */
  helpOpen: boolean;
  expeditionOpen: boolean;
  /** Действия персонажа (растущие счётчики и переключатели). */
  armed: boolean;
  swingAt: number;
  weapon: number;
  guard: boolean;
  hasGear: boolean;
  wings: boolean;
  flying: boolean;
  parrot: boolean;
  hasBell: boolean;
  bellCd: number;
  emoteAt: number;
  chatMine: number;
  chestNear: boolean;
  chestCarried: number;
  inBoat: boolean;
  boatBuilt: boolean;
  rod: boolean;
  /** Накопительные счётчики королевства (world.stats). */
  stats: Record<string, number>;
  tools: number;
  camps: number;
  campCanBuild: boolean;
  residents: number;
  taken: number;
  guards: number;
  wolves: number;
  wolfKinds: Set<string>;
  boss: boolean;
  siege: boolean;
  zone: number;
  gateNear: boolean;
  ancient: boolean;
  clues: number;
  helmNear: boolean;
  helming: boolean;
  sail: boolean;
  anchor: boolean;
  moored: boolean;
  docking: boolean;
  gangway: boolean;
  canDock: boolean;
  voyageFix: boolean;
  shipLaunched: boolean;
  storm: boolean;
}

export interface Step {
  text: Text;
  /** Вариант для сенсорных экранов (движение, кнопки). */
  touchText?: Text;
  /** Вариант для клавиатуры: {move}, {interact} и т.п. заменяются на действующие клавиши. */
  keysText?: Text;
  /** Вариант для геймпада: {confirm}, {attack} и т.п. заменяются на значки кнопок. */
  padText?: Text;
  /** Шаг засчитывается только по факту действия; без `done` это объяснение с кнопкой «Далее». */
  done?: (f: Facts, base: Facts) => boolean;
  target?: Target;
  /** Что подсветить прямо сейчас (кнопка, окно, ресурс); если кнопки нет на экране, ведём к `target`. */
  point?: (f: Facts) => Target;
  /** Для повтора урока в обжитом королевстве: засчитывать только новое, а не то, что уже есть. */
  again?: { done: (f: Facts, base: Facts) => boolean; count?: (f: Facts, base: Facts) => [number, number] };
  /** Коротко: что сделать на этом шаге. */
  goal?: Text;
  /** Счётчик цели: сколько есть и сколько нужно. */
  count?: (f: Facts, base: Facts) => [number, number];
  /** Шаг пропускается, если условие ложно (кооператив и т. п.). */
  when?: (f: Facts) => boolean;
}

export interface Tutorial {
  id: string;
  category: Category;
  mentor: Mentor;
  title: Text;
  /** Игрок получил доступ к механике: наставник появляется только тогда. */
  unlock: (f: Facts) => boolean;
  steps: Step[];
}

/** Личный прогресс обучения (хранится на сервере на пользователя). */
export interface Progress {
  done: string[];
  skipped: string[];
  /** Уже встречавшиеся механики: доступны в справочнике и сами повторно не всплывают. */
  seen: string[];
  active: string | null;
  step: number;
  hints: boolean;
}

export const EMPTY_PROGRESS: Progress = { done: [], skipped: [], seen: [], active: null, step: 0, hints: true };
