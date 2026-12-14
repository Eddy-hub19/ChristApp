import {
  BOSS,
  BOSS_CHAPTER,
  CHAPTERS,
  FRUIT_HEAL,
  MARKET,
  POP,
  marketGet,
  KINGDOM,
  MAX_LEVEL,
  MAX_VILLAGERS,
  HOUSE_REST_COOLDOWN_MS,
  PRODUCTION,
  RES_CODE,
  SOLO,
  scaled,
  SITES,
  SOLID_RADIUS,
  SPAWN,
  STOCK_CAP,
  STORAGE_CAP,
  STORE_RES,
  TERRITORIES,
  TOOLS,
  TOWER,
  towerRange,
  WOLF_SPAWNS,
  upgradeCost,
  type GoalDef,
  type KingdomMode,
  type ResType,
  type SiteDef,
} from './kingdom.config';
import { generateMap, insideRects, moveWithin, nodeActive, territoryAt, walkRects, type GameMap, type NodeKind } from './kingdom.map';
import type { Rect } from './kingdom.config';

/**
 * Чиста симуляція однієї кімнати «Королівства» (без сокетів і БД): тік 10 Hz, два слоти гравців, вузли ресурсів, будівельні
 * майданчики (побудова й покращення до 3 рівня), виробництво, вежі, вовки й вожак. Сервер авторитетний: клієнт шле лише намір руху,
 * усе інше (добування, здача, удар, укус) - автоматично тут. Глави 1-6 + «кампанію пройдено» (chapter = 7).
 */

const CODE_TO_RES: Record<string, ResType> = { w: 'wood', s: 'stone', f: 'food', i: 'iron' };
const TOOL_COUNT = TOOLS.names.length;
const SWORD = 0;
const AXE = 1;
const PICK = 2;
const BAG = 3;

/** Результат `use`: ok - зроблено; bad - некоректний запит; far - далеко; poor - не вистачає ресурсів на складі; cap - склад/рюкзак повні; none - нема що переносити; cooldown; locked - не відкрито/не збудовано/глава. */
export type UseResult = 'ok' | 'bad' | 'far' | 'poor' | 'cap' | 'none' | 'cooldown' | 'locked';
export type Tools = [number, number, number, number];
const RES_OF_NODE: Partial<Record<NodeKind, ResType>> = { tree: 'wood', rock: 'stone', bush: 'food', ore: 'iron' };
const STORAGE_SITE = 1;
const FORGE_SITE = 6;
const CASTLE_SITE = 9;
const STATS_EVERY_MS = 500;
const LAST_CHAPTER = CHAPTERS.length + 1;
/** Фруктовые узлы: вид -> код плода. */
const FRUIT_OF_NODE: Partial<Record<NodeKind, string>> = { apple: 'a', pear: 'p', berry: 'b' };
/** Что можно обменивать на рынке (и в каких главах открыто хранение). */
const MARKET_CODES = Object.keys(MARKET.value);

export interface Player {
  uid: string;
  name: string;
  skin: number;
  x: number;
  y: number;
  ang: number;
  /** Намір руху: сила 0..1. */
  pw: number;
  /** Рюкзак: стек кодів ресурсів (останній - зверху). */
  carry: string[];
  online: boolean;
  stunUntil: number;
  gatherAt: number;
  deliverAt: number;
  attackAt: number;
  /** Здоров'я в половинках сердець; 0 - загинула (оживає на точці появи). */
  hp: number;
  /** Коли оживе (0 - жива). */
  deadUntil: number;
  hurtAt: number;
  regenAt: number;
  /** Меч в руке: без него не бьёт (ни кнопкой, ни автоударом). Не сохраняется: при входе меч всегда в руке. */
  armed: boolean;
  /** Коли востаннє приходив ввід (мс кімнати). */
  inAt: number;
  /** Коли знову можна відпочити в домі (мс кімнати); не зберігається. */
  restAt: number;
}

export interface Wolf {
  id: number;
  x: number;
  y: number;
  hp: number;
  born: number;
  bitesAt: number;
  boss: boolean;
  speed: number;
  biteRange: number;
}

export interface SiteState {
  have: Partial<Record<ResType, number>>;
  built: boolean;
  /** 0 - не збудовано, 1..MAX_LEVEL. */
  level: number;
  /** Накопичене виробництво (лише sawmill/farm/bakery). */
  stock: number;
}

/** Лічильники прогресу поточної глави: дерево, камінь, їжа, залізо, вовки, вожак. Скидаються при переході на наступну главу (крім вожака). */
export interface Stats {
  w: number;
  s: number;
  f: number;
  i: number;
  kills: number;
  boss: number;
  /** Плоды: яблоки, груши, ягоды (собрано за главу). */
  a: number;
  p: number;
  b: number;
  /** Плодов сложено на склад, обменов на рынке, выросло маленьких овечек (за главу). */
  dep: number;
  trade: number;
  grown: number;
}

/** Житель королевства. Задел под этап 3: у каждого свой id, дом, здоровье и состояние (0 - живёт дома). Позицию клиент считает детерминированно из id и времени. */
export interface Resident {
  id: number;
  /** Маленькая овечка (растёт) или взрослая. */
  kid: boolean;
  /** Майданчик-дом (или замок), где живёт. */
  home: number;
  /** Когда вырастет (мс комнаты), только у kid. */
  growAt: number;
  /** Здоровье в половинках сердец. */
  hp: number;
  /** Состояние: 0 - дома. Зарезервировано под похищение/проклятие (этап 3). */
  st: number;
}

/** Що пишемо в БД (JSON): лише зміни відносно карти за seed і мінімум про гравців. Вовки не зберігаються. Нові поля - необовʼязкові (формат MVP читається). */
export interface PersistedRoom {
  v: 1;
  seed: number;
  chapter: number;
  /** Глави, за які нагороду вже видано в цій кімнаті (глобальний захист - `KingdomReward`). */
  done: number[];
  /** Кому з гравців належить нагорода за главу (хто був у кімнаті в момент завершення): глава -> userId[]. */
  rewardees?: Record<number, string[]>;
  /** Вузли, що відрізняються від повних: [індекс, залишок, мс до відновлення]. */
  nodes: [number, number, number][];
  sites: { id: number; have: Partial<Record<ResType, number>>; built: boolean; level?: number; stock?: number }[];
  players: { uid: string; name: string; skin: number; x: number; y: number; carry: string[] }[];
  stats?: Partial<Stats>;
  /** Жители: [id, kid 0|1, дом, мс до роста, hp, состояние]. Нет в старых сохранениях: взрослые создаются по правилам домов. */
  residents?: [number, number, number, number, number, number][];
  /** Следующий id жителя и мс до следующего рождения. */
  nextRes?: number;
  popIn?: number;
  /** Режим; немає в старих збереженнях (там завжди кооператив). */
  mode?: KingdomMode;
  /** Спільний склад: код ресурсу -> кількість. Немає в старих збереженнях. */
  store?: Record<string, number>;
  /** Рівні інструментів [меч, сокира, кирка, сумка]. Немає в старих збереженнях (меч виводиться з кузні). */
  tools?: number[];
}

/** Подія для менеджера (збереження, нагороди), не для клієнта. */
export type RoomSignal = { kind: 'built'; siteId: number } | { kind: 'chapter'; chapter: number };

/** Подія світу для клієнта (йде в знімку `e`). */
export type WorldEvent = (string | number)[];

export interface Snapshot {
  /** Номер тіка. */
  t: number;
  /** [слот, x, y, кут°, рухається, онлайн, рюкзак, оглушений] */
  p: (number | string)[][];
  /** [id, x, y, hp, вожак] */
  w: number[][];
  e?: WorldEvent[];
}

export function nodeMax(kind: NodeKind): number {
  switch (kind) {
    case 'tree':
      return KINGDOM.node.treeRes;
    case 'rock':
      return KINGDOM.node.rockRes;
    case 'bush':
      return KINGDOM.node.bushRes;
    case 'apple':
      return KINGDOM.node.appleRes;
    case 'pear':
      return KINGDOM.node.pearRes;
    case 'berry':
      return KINGDOM.node.berryRes;
    default:
      return KINGDOM.node.oreRes;
  }
}

function regenOf(kind: NodeKind): number {
  switch (kind) {
    case 'tree':
      return KINGDOM.node.treeRegenMs;
    case 'rock':
      return KINGDOM.node.rockRegenMs;
    case 'bush':
      return KINGDOM.node.bushRegenMs;
    case 'apple':
      return KINGDOM.node.appleRegenMs;
    case 'pear':
      return KINGDOM.node.pearRegenMs;
    case 'berry':
      return KINGDOM.node.berryRegenMs;
    default:
      return KINGDOM.node.oreRegenMs;
  }
}

export function costOf(site: SiteDef): [ResType, number][] {
  return Object.entries(site.cost) as [ResType, number][];
}

/** Жителі: кожен дім дає 1 + рівень, замок +2; не більше MAX_VILLAGERS. */
export function villagersOf(sites: readonly { built: boolean; level: number }[]): number {
  let n = 0;
  SITES.forEach((d, i) => {
    const s = sites[i];
    if (!s?.built) return;
    if (d.type === 'house') n += 1 + s.level;
    else if (d.type === 'castle') n += 2;
  });
  return Math.min(MAX_VILLAGERS, n);
}

export class KingdomRoom {
  readonly map: GameMap;
  readonly seed: number;
  /** Режим гри: соло (один гравець, легша економіка й вороги) або кооператив. */
  readonly mode: KingdomMode;
  players: Player[] = [];
  /** Залишок ресурсу кожного вузла (індекс = індекс у map.nodes). */
  res: number[];
  /** Коли вузол відновиться (мс кімнати), 0 - не чекає. */
  regenAt: number[];
  sites: SiteState[];
  wolves: Wolf[] = [];
  chapter = 1;
  done = new Set<number>();
  rewardees: Record<number, string[]> = {};
  stats: Stats = { w: 0, s: 0, f: 0, i: 0, kills: 0, boss: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0 };
  /** Жители (все; рисуются и считаются активными первые POP.active). */
  residents: Resident[] = [];
  private nextResId = 1;
  private popAt = 0;
  /** Час симуляції, мс. Росте лише поки кімната крутиться. */
  time = 0;
  tick = 0;
  /** Є зміни прогресу, які ще не збережені в БД. */
  dirty = false;
  /** Змінились лише позиції/рюкзаки (зберігаємо при вивантаженні, але не раз на 60 с). */
  posDirty = false;
  private events: WorldEvent[] = [];
  private signals: RoomSignal[] = [];
  private nextWolfId = 1;
  private nextWolfAt: number;
  private lastSentAt = -1e9;
  private lastMoving = true;
  private walk: Rect[] = [];
  private activeNodes: number[] = [];
  private prodAt: number[];
  private towerAt: number[];
  private statsDirty = false;
  private statsAt = 0;
  /** Спільний склад обох гравців: код -> кількість (без нулів). */
  store: Record<string, number> = {};
  tools: Tools = [0, 0, 0, 0];

  constructor(
    seed: number,
    private readonly rand: () => number = Math.random,
    mode: KingdomMode = 'coop',
  ) {
    this.mode = mode === 'solo' ? 'solo' : 'coop';
    this.seed = seed;
    this.map = generateMap(seed);
    this.res = this.map.nodes.map((n) => nodeMax(n.kind));
    this.regenAt = this.map.nodes.map(() => 0);
    this.sites = SITES.map(() => ({ have: {}, built: false, level: 0, stock: 0 }));
    this.prodAt = SITES.map(() => 0);
    this.towerAt = SITES.map(() => 0);
    this.nextWolfAt = KINGDOM.wolf.firstSpawnMs;
    this.setChapter(1);
  }

  /** Глава змінює відкриті території: перераховуємо область ходьби й доступні вузли. */
  private setChapter(ch: number) {
    this.chapter = Math.max(1, Math.min(LAST_CHAPTER, ch | 0));
    this.walk = walkRects(this.chapter);
    this.activeNodes = [];
    this.map.nodes.forEach((n, i) => {
      if (nodeActive(n, this.chapter)) this.activeNodes.push(i);
    });
  }

  static restore(p: PersistedRoom, rand?: () => number): KingdomRoom {
    const room = new KingdomRoom(p.seed, rand, p.mode === 'solo' ? 'solo' : 'coop');
    room.setChapter(p.chapter);
    room.done = new Set(p.done ?? []);
    room.rewardees = { ...(p.rewardees ?? {}) };
    for (const [i, left, regenIn] of p.nodes ?? []) {
      if (i >= 0 && i < room.res.length) {
        room.res[i] = Math.max(0, Math.min(nodeMax(room.map.nodes[i].kind), left | 0));
        room.regenAt[i] = room.res[i] === 0 ? Math.max(0, regenIn | 0) || 1 : 0;
      }
    }
    for (const s of p.sites ?? []) {
      if (s.id >= 0 && s.id < room.sites.length) {
        const built = !!s.built;
        const level = built ? Math.max(1, Math.min(MAX_LEVEL, (s.level ?? 1) | 0)) : 0;
        const stock = Math.max(0, Math.min(STOCK_CAP + 2 * (MAX_LEVEL - 1), (s.stock ?? 0) | 0));
        room.sites[s.id] = { have: { ...s.have }, built, level, stock };
      }
    }
    // склад і інструменти (старі збереження: меч - з кузні, щоб шкода не змінилась)
    for (const [code, n] of Object.entries(p.store ?? {})) {
      if (code in STORE_RES && typeof n === 'number' && Number.isFinite(n) && n > 0) room.store[code] = n | 0;
    }
    if (Array.isArray(p.tools)) {
      room.tools = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(TOOLS.maxLevel, (p.tools![i] ?? 0) | 0))) as Tools;
    } else {
      const f = room.sites[FORGE_SITE];
      room.tools[SWORD] = (f.built ? 1 : 0) + (f.built && f.level >= 3 ? 1 : 0);
    }
    // побудовані будівлі раніше накопичували ресурси на покращення в `have`: тепер покращення платиться зі складу, переносимо туди
    room.sites.forEach((st) => {
      if (!st.built) return;
      for (const [t, n] of Object.entries(st.have) as [ResType, number][]) {
        if (n > 0) room.store[RES_CODE[t]] = (room.store[RES_CODE[t]] ?? 0) + (n | 0);
      }
      st.have = {};
    });
    for (const k of Object.keys(room.stats) as (keyof Stats)[]) {
      const v = p.stats?.[k];
      if (typeof v === 'number' && Number.isFinite(v)) room.stats[k] = Math.max(0, v | 0);
    }
    for (const r of p.residents ?? []) {
      const [id, kid, home, growIn, hp, st] = r;
      if (!Number.isInteger(id) || id < 1 || !room.sites[home]?.built || room.residents.some((x) => x.id === id)) continue;
      const k = kid === 1;
      room.residents.push({ id, kid: k, home, growAt: k ? Math.max(1, growIn | 0) : 0, hp: Math.max(1, Math.min(k ? POP.hpKid : POP.hpAdult, hp | 0)) , st: st | 0 });
    }
    room.nextResId = Math.max(p.nextRes ?? 1, ...room.residents.map((r) => r.id + 1), 1);
    room.popAt = Math.max(0, p.popIn ?? 0);
    room.syncHomes(true);
    for (const pl of (p.players ?? []).slice(0, room.mode === 'solo' ? 1 : 2)) {
      const np = room.makePlayer(pl.uid, pl.name, pl.skin, pl.x, pl.y, pl.carry);
      room.pullIn(np);
      room.players.push(np);
    }
    // місткість могла впасти (рюкзак повинен вміщатись)
    for (const pl of room.players) pl.carry.length = Math.min(pl.carry.length, room.capacity());
    return room;
  }

  serialize(): PersistedRoom {
    const nodes: [number, number, number][] = [];
    this.res.forEach((left, i) => {
      if (left !== nodeMax(this.map.nodes[i].kind))
        nodes.push([i, left, left === 0 ? Math.max(1, Math.round(this.regenAt[i] - this.time)) : 0]);
    });
    return {
      v: 1,
      seed: this.seed,
      chapter: this.chapter,
      done: [...this.done],
      rewardees: this.rewardees,
      nodes,
      sites: this.sites.map((s, id) => ({ id, have: { ...s.have }, built: s.built, level: s.level, stock: s.stock })),
      players: this.players.map((p) => ({
        uid: p.uid,
        name: p.name,
        skin: p.skin,
        x: Math.round(p.x),
        y: Math.round(p.y),
        carry: [...p.carry],
      })),
      stats: { ...this.stats },
      residents: this.residents.map((r) => [r.id, r.kid ? 1 : 0, r.home, r.kid ? Math.max(1, Math.round(r.growAt - this.time)) : 0, r.hp, r.st]),
      nextRes: this.nextResId,
      popIn: Math.max(0, Math.round(this.popAt - this.time)),
      mode: this.mode,
      store: { ...this.store },
      tools: [...this.tools],
    };
  }

  private makePlayer(uid: string, name: string, skin: number, x: number, y: number, carry: string[] = []): Player {
    return {
      uid,
      name,
      skin,
      x,
      y,
      ang: 0,
      pw: 0,
      carry: carry.filter((c) => c in STORE_RES),
      online: false,
      stunUntil: 0,
      gatherAt: 0,
      deliverAt: 0,
      attackAt: 0,
      armed: true,
      hp: KINGDOM.player.maxHp,
      deadUntil: 0,
      hurtAt: -1e9,
      regenAt: 0,
      inAt: 0,
      restAt: 0,
    };
  }

  /** Якщо точка поза відкритою територією (стара позиція, закритий острів) - переносимо в найближчу точку області ходьби. */
  private pullIn(p: Player) {
    if (insideRects(p.x, p.y, this.walk)) return;
    let bx = p.x;
    let by = p.y;
    let bd = Infinity;
    for (const r of this.walk) {
      const cx = Math.max(r.x0, Math.min(r.x1, p.x));
      const cy = Math.max(r.y0, Math.min(r.y1, p.y));
      const d = (cx - p.x) ** 2 + (cy - p.y) ** 2;
      if (d < bd) {
        bd = d;
        bx = cx;
        by = cy;
      }
    }
    p.x = bx;
    p.y = by;
  }

  private built(id: number): boolean {
    return !!this.sites[id]?.built;
  }

  /** Місткість рюкзака: початкова + бонус складу за кожен його рівень + сумка (інструмент). */
  capacity(): number {
    const st = this.sites[STORAGE_SITE];
    return KINGDOM.player.capacity + (st?.built ? KINGDOM.storageCapacityBonus * st.level : 0) + TOOLS.bagCapacity * this.tools[BAG];
  }

  /** Інтервал між ударами по ресурсу: швидше з кузнею; сокира прискорює дерева, кирка - камінь і руду. */
  gatherMs(kind?: NodeKind): number {
    const f = this.sites[FORGE_SITE];
    let ms: number = KINGDOM.player.gatherMs;
    if (f.built) ms *= KINGDOM.forgeGatherMul * Math.pow(KINGDOM.forgeLevelMul, f.level - 1);
    if (kind === 'tree') ms *= 1 - TOOLS.gatherCut * this.tools[AXE];
    else if (kind === 'rock' || kind === 'ore') ms *= 1 - TOOLS.gatherCut * this.tools[PICK];
    return ms;
  }

  /** Шкода від удару овечки: 1 + рівень меча (0..3). Рахує лише сервер. */
  damage(): number {
    return KINGDOM.player.attackDamage + this.tools[SWORD];
  }

  /** Місткість спільного складу (сумарно за всіма ресурсами): 0, поки склад не збудовано. */
  storeCap(): number {
    const st = this.sites[STORAGE_SITE];
    return st?.built ? STORAGE_CAP[Math.min(STORAGE_CAP.length, st.level) - 1] : 0;
  }

  storeTotal(): number {
    let n = 0;
    for (const k in this.store) n += this.store[k];
    return n;
  }

  /** Активные жители (для бонуса производства и показа): не больше MAX_VILLAGERS. */
  villagers(): number {
    return Math.min(MAX_VILLAGERS, Math.max(villagersOf(this.sites), this.residents.length));
  }

  /** Вместимость жилья: дома `houseBase + уровень`, замок `castle`. */
  popCap(): number {
    let n = 0;
    SITES.forEach((d, i) => {
      const s = this.sites[i];
      if (!s?.built) return;
      if (d.type === 'house') n += POP.houseBase + s.level;
      else if (d.type === 'castle') n += POP.castle;
    });
    return n;
  }

  private homeCount(home: number): number {
    let n = 0;
    for (const r of this.residents) if (r.home === home) n++;
    return n;
  }

  /**
   * Каждый построенный дом гарантированно населён взрослыми (1 + уровень), замок - двумя (как раньше считалась формула жителей):
   * старые королевства получают тех же жителей, новые приходят сразу после постройки. Идемпотентно. `quiet` - без событий (restore).
   */
  private syncHomes(quiet = false) {
    SITES.forEach((d, id) => {
      const s = this.sites[id];
      if (!s?.built || (d.type !== 'house' && d.type !== 'castle')) return;
      const want = d.type === 'castle' ? POP.castle : 1 + s.level;
      while (this.homeCount(id) < want) {
        const r: Resident = { id: this.nextResId++, kid: false, home: id, growAt: 0, hp: POP.hpAdult, st: 0 };
        this.residents.push(r);
        this.dirty = true;
        if (!quiet) this.emit('N', r.id, 0, r.home);
      }
    });
  }

  /** Рост малышей и рождение новых жителей за еду со склада (по меткам времени, без таймеров на жителя). */
  private stepPopulation(T: number) {
    for (const r of this.residents) {
      if (r.kid && T >= r.growAt) {
        r.kid = false;
        r.hp = POP.hpAdult;
        this.stats.grown++;
        this.statsDirty = true;
        this.dirty = true;
        this.emit('Y', r.id);
      }
    }
    if (this.chapter < 8 || T < this.popAt) return;
    this.popAt = T + 5000;
    if (this.residents.length >= this.popCap()) return;
    // дом, где больше всего свободных мест
    let home = -1;
    let free = 0;
    SITES.forEach((d, id) => {
      const s = this.sites[id];
      if (!s?.built || d.type !== 'house') return;
      const f = POP.houseBase + s.level - this.homeCount(id);
      if (f > free) {
        free = f;
        home = id;
      }
    });
    if (home < 0) return;
    // оплата со склада: сперва обычная еда, затем плоды
    let need: number = POP.birthCost;
    const take: [string, number][] = [];
    for (const c of ['f', 'a', 'p', 'b']) {
      const n = Math.min(need, this.store[c] ?? 0);
      if (n > 0) {
        take.push([c, n]);
        need -= n;
      }
      if (need === 0) break;
    }
    if (need > 0) return;
    for (const [c, n] of take) this.setStore(c, (this.store[c] ?? 0) - n);
    const r: Resident = { id: this.nextResId++, kid: true, home, growAt: T + POP.growMs, hp: POP.hpKid, st: 0 };
    this.residents.push(r);
    this.popAt = T + POP.birthMs;
    this.dirty = true;
    this.emit('N', r.id, 1, home);
  }

  slotOf(uid: string): number {
    return this.players.findIndex((p) => p.uid === uid);
  }

  /** Посадити гравця в слот (існуючого повертає). -1 - місць нема. Ім'я й скін оновлюються. */
  addPlayer(uid: string, name: string, skin: number): number {
    let i = this.slotOf(uid);
    if (i < 0) {
      if (this.players.length >= (this.solo ? 1 : 2)) return -1;
      const dx = this.players.length === 0 ? -26 : 26;
      this.players.push(this.makePlayer(uid, name, skin, SPAWN.x + dx, SPAWN.y));
      i = this.players.length - 1;
      this.dirty = true;
    }
    const p = this.players[i];
    if (p.name !== name || p.skin !== skin) this.dirty = true;
    p.name = name;
    p.skin = skin;
    return i;
  }

  /** Убрати гравця зі слота (вихід із королівства). Решта слотів зсувається. */
  removePlayer(uid: string): boolean {
    const i = this.slotOf(uid);
    if (i < 0) return false;
    this.players.splice(i, 1);
    this.dirty = true;
    return true;
  }

  setOnline(uid: string, online: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p || p.online === online) return;
    p.online = online;
    if (!online) p.pw = 0;
    this.posDirty = true;
  }

  get onlineCount(): number {
    return this.players.reduce((n, p) => n + (p.online ? 1 : 0), 0);
  }

  /** Намір руху. Валідуємо: скінченні числа, сила 0..1. Швидкість задає лише сервер. */
  setInput(uid: string, ang: number, pw: number) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return;
    if (!Number.isFinite(ang) || !Number.isFinite(pw)) return;
    p.ang = ang;
    p.pw = Math.max(0, Math.min(1, pw));
    p.inAt = this.time;
  }

  drainSignals(): RoomSignal[] {
    const s = this.signals;
    this.signals = [];
    return s;
  }

  private emit(...e: WorldEvent) {
    this.events.push(e);
  }

  /** Один тік симуляції; dt у мс. Викликається лише поки є онлайн-гравці. */
  step(dt: number) {
    this.time += dt;
    this.tick++;
    const T = this.time;
    this.regrow(T);
    for (const p of this.players) if (p.online) this.stepPlayer(p, dt, T);
    this.stepWolves(dt, T);
    this.spawnWolves(T);
    this.spawnBoss(T);
    this.produce(T);
    this.stepTowers(T);
    this.stepPopulation(T);
    this.checkChapters();
    this.flushStats(T);
  }

  private regrow(T: number) {
    for (let i = 0; i < this.res.length; i++) {
      if (this.res[i] === 0 && this.regenAt[i] > 0 && T >= this.regenAt[i]) {
        this.res[i] = nodeMax(this.map.nodes[i].kind);
        this.regenAt[i] = 0;
        this.dirty = true;
        this.emit('n', i, this.res[i]);
      }
    }
  }

  private stepPlayer(p: Player, dt: number, T: number) {
    const C = KINGDOM.player;
    if (p.pw > 0 && T - p.inAt > C.inputTimeoutMs) p.pw = 0;
    if (p.deadUntil > 0) {
      if (T < p.deadUntil) return;
      this.respawn(p);
    } else if (p.hp < C.maxHp && T - p.hurtAt > C.regenCalmMs && T >= p.regenAt) {
      p.hp++;
      p.regenAt = T + C.regenMs;
      this.emit('H', this.slotIndex(p), p.hp);
    }
    const stunned = T < p.stunUntil;
    if (!insideRects(p.x, p.y, this.walk)) this.pullIn(p);
    if (!stunned && p.pw > 0) {
      const sp = C.speed * p.pw * (dt / 1000);
      [p.x, p.y] = moveWithin(this.walk, p.x, p.y, p.x + Math.cos(p.ang) * sp, p.y + Math.sin(p.ang) * sp);
      this.posDirty = true;
    }
    // побудовані будівлі твердi: виштовхуємо (якщо виштовхування не виводить за межі території)
    for (let i = 0; i < SITES.length; i++) {
      if (!this.sites[i].built) continue;
      const R = SOLID_RADIUS[SITES[i].type];
      const dx = p.x - SITES[i].x;
      const dy = p.y - SITES[i].y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        const nx = SITES[i].x + (dx / d) * R;
        const ny = SITES[i].y + (dy / d) * R;
        if (insideRects(nx, ny, this.walk)) {
          p.x = nx;
          p.y = ny;
        } else this.pullIn(p);
      }
    }
    if (stunned) return;
    this.autoGather(p, T);
    this.autoDeliver(p, T);
    this.autoAttack(p, T);
  }

  private slotIndex(p: Player) {
    return this.players.indexOf(p);
  }

  private bump(code: 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b') {
    this.stats[code]++;
    this.statsDirty = true;
  }

  /** Добування: найближчий живий вузол відкритих територій у радіусі, якщо в рюкзаку є місце (руда - лише з кузнею). */
  private autoGather(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.gatherAt || p.carry.length >= this.capacity()) return;
    let best = -1;
    let bestD: number = C.gatherRange;
    const nodes = this.map.nodes;
    const forge = this.built(FORGE_SITE);
    for (const i of this.activeNodes) {
      if (this.res[i] <= 0) continue;
      const n = nodes[i];
      if (n.kind === 'ore' && !forge) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return;
    const fruit = FRUIT_OF_NODE[nodes[best].kind];
    p.gatherAt = T + (fruit ? KINGDOM.node.fruitGatherMs : this.gatherMs(nodes[best].kind));
    this.res[best]--;
    const code = fruit ?? RES_CODE[RES_OF_NODE[nodes[best].kind]!];
    p.carry.push(code);
    this.bump(code as 'w' | 's' | 'f' | 'i' | 'a' | 'p' | 'b');
    this.dirty = true;
    this.posDirty = true;
    this.emit('h', this.slotIndex(p), best, this.res[best]);
    if (this.res[best] === 0) this.regenAt[best] = T + regenOf(nodes[best].kind);
  }

  /** Радіус, у якому овечка дістає до майданчика: не менший за твердий радіус будівлі + запас (щоб замок/склад не були недосяжні). */
  private reach(id: number): number {
    return Math.max(KINGDOM.player.deliverRange, SOLID_RADIUS[SITES[id].type] + 12);
  }

  get solo(): boolean {
    return this.mode === 'solo';
  }

  /** Ціна з урахуванням режиму (у соло дешевше). */
  private priced(list: [ResType, number][]): [ResType, number][] {
    return this.solo ? list.map(([t, n]) => [t, scaled(n, true)] as [ResType, number]) : list;
  }

  /** Що ще потрібно майданчику для побудови; null - нічого не приймає (збудовано або ще не відкрито). Покращення - зі складу (`use`), не авто-здачею. */
  private needOf(id: number): [ResType, number][] | null {
    const def = SITES[id];
    const st = this.sites[id];
    if (!st.built && def.chapter <= this.chapter) return this.priced(costOf(def));
    return null;
  }

  /**
   * Здача на найближчий майданчик, що будується, у радіусі: по одній одиниці, потрібного типу (зверху стека). Збудовані будівлі
   * нічого не приймають (покращення - зі складу), у склад нічого не вивантажується автоматично. Інакше - забираємо виробіток з будівлі.
   */
  private autoDeliver(p: Player, T: number) {
    const C = KINGDOM.player;
    if (T < p.deliverAt) return;
    if (p.carry.length > 0) {
      {
        for (let id = 0; id < SITES.length; id++) {
          const st = this.sites[id];
          if (st.built) continue;
          const need = this.needOf(id);
          if (!need || Math.hypot(SITES[id].x - p.x, SITES[id].y - p.y) > this.reach(id)) continue;
          for (let k = p.carry.length - 1; k >= 0; k--) {
            const type = CODE_TO_RES[p.carry[k]];
            const want = need.find(([t]) => t === type)?.[1] ?? 0;
            if ((st.have[type] ?? 0) >= want) continue;
            p.carry.splice(k, 1);
            st.have[type] = (st.have[type] ?? 0) + 1;
            p.deliverAt = T + C.deliverMs;
            this.dirty = true;
            this.posDirty = true;
            this.emit('d', this.slotIndex(p), id, RES_CODE[type]);
            if (need.every(([t, n]) => (st.have[t] ?? 0) >= n)) {
              st.have = {};
              const capBefore = this.capacity();
              st.built = true;
              st.level = 1;
              this.emit('B', id);
              this.syncHomes();
              this.emitCap(capBefore);
              this.signals.push({ kind: 'built', siteId: id });
            }
            return;
          }
        }
      }
    }
    // забрати виробіток
    if (p.carry.length >= this.capacity()) return;
    for (let id = 0; id < SITES.length; id++) {
      const st = this.sites[id];
      const prod = PRODUCTION[SITES[id].type];
      if (!prod || !st.built || st.stock <= 0) continue;
      if (Math.hypot(SITES[id].x - p.x, SITES[id].y - p.y) > this.reach(id)) continue;
      st.stock--;
      const code = RES_CODE[prod.res];
      p.carry.push(code);
      this.bump(code as 'w' | 's' | 'f' | 'i');
      p.deliverAt = T + C.deliverMs;
      this.dirty = true;
      this.posDirty = true;
      this.emit('T', this.slotIndex(p), id, code);
      this.emit('P', id, st.stock);
      return;
    }
  }

  private produce(T: number) {
    for (let id = 0; id < SITES.length; id++) {
      const def = SITES[id];
      const prod = PRODUCTION[def.type];
      const st = this.sites[id];
      if (!prod || !st.built) continue;
      const cap = STOCK_CAP + 2 * (st.level - 1);
      if (st.stock >= cap) {
        this.prodAt[id] = 0;
        continue;
      }
      const every = prod.everyMs / (1 + 0.15 * this.villagers()) / (1 + 0.25 * (st.level - 1));
      if (this.prodAt[id] === 0) {
        this.prodAt[id] = T + every;
        continue;
      }
      if (T >= this.prodAt[id]) {
        st.stock++;
        this.prodAt[id] = T + every;
        this.dirty = true;
        this.emit('P', id, st.stock);
      }
    }
  }

  private stepTowers(T: number) {
    if (this.wolves.length === 0) return;
    for (let id = 0; id < SITES.length; id++) {
      const st = this.sites[id];
      if (SITES[id].type !== 'tower' || !st.built || T < this.towerAt[id]) continue;
      let best: Wolf | null = null;
      let bestD: number = towerRange(st.level);
      for (const w of this.wolves) {
        const d = Math.hypot(w.x - SITES[id].x, w.y - SITES[id].y);
        if (d < bestD) {
          bestD = d;
          best = w;
        }
      }
      if (!best) continue;
      this.towerAt[id] = T + TOWER.everyMs;
      best.hp -= st.level;
      this.emit('t', id, best.id, Math.max(0, best.hp));
      if (best.hp <= 0) this.killWolf(best);
    }
  }

  private killWolf(w: Wolf) {
    this.wolves = this.wolves.filter((x) => x !== w);
    this.stats.kills++;
    if (w.boss) this.stats.boss = 1;
    this.statsDirty = true;
    this.dirty = true;
    this.emit('k', w.id, 1);
  }

  private autoAttack(p: Player, T: number) {
    const C = KINGDOM.player;
    if (!p.armed || T < p.attackAt || this.wolves.length === 0) return;
    let best: Wolf | null = null;
    let bestD: number = C.attackRange;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - (w.boss ? 14 : 0);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (!best) return;
    p.attackAt = T + C.attackMs;
    this.emit('z', this.slotIndex(p), Math.round(Math.atan2(best.y - p.y, best.x - p.x) * 100) / 100);
    const dmg = this.damage();
    best.hp -= dmg;
    this.emit('a', this.slotIndex(p), best.id, Math.max(0, best.hp), dmg);
    if (best.hp <= 0) this.killWolf(best);
  }

  /** Достать/убрать меч. `armed` не задан - переключить. */
  setArmed(uid: string, armed?: boolean) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online) return;
    const v = typeof armed === 'boolean' ? armed : !p.armed;
    if (v === p.armed) return;
    p.armed = v;
    this.emit('q', this.slotIndex(p), v ? 1 : 0);
  }

  /** Змах мечем (кнопка): сектор перед овечкою, автонаведення на найближчого вовка в радіусі; влучає в усіх у секторі. */
  swing(uid: string) {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.armed || !p.online || p.deadUntil > 0 || this.time < p.stunUntil || this.time < p.attackAt) return;
    const C = KINGDOM.player;
    p.attackAt = this.time + C.swingMs;
    let ang = p.ang;
    let nearest: Wolf | null = null;
    let nd: number = C.swingRange;
    for (const w of this.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - (w.boss ? 14 : 0);
      if (d < nd) {
        nd = d;
        nearest = w;
      }
    }
    if (nearest) ang = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    this.emit('z', this.slotIndex(p), Math.round(ang * 100) / 100);
    const dmg = this.damage();
    for (const w of [...this.wolves]) {
      const d = Math.hypot(w.x - p.x, w.y - p.y) - (w.boss ? 14 : 0);
      if (d > C.swingRange) continue;
      let da = Math.abs(Math.atan2(w.y - p.y, w.x - p.x) - ang);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > C.swingArc / 2 && d > 30) continue;
      w.hp -= dmg;
      this.emit('a', this.slotIndex(p), w.id, Math.max(0, w.hp), dmg);
      if (w.hp <= 0) this.killWolf(w);
    }
  }

  private emitCap(before: number) {
    const now = this.capacity();
    if (now !== before) this.emit('M', now);
  }

  private costOfTool(tool: number, level: number): [ResType, number][] {
    const c = TOOLS.cost[tool][level - 1] as Record<string, number>;
    return this.priced(Object.entries(c).map(([code, n]) => [CODE_TO_RES[code], n] as [ResType, number]));
  }

  private canPay(cost: [ResType, number][]): boolean {
    return cost.every(([t, n]) => (this.store[RES_CODE[t]] ?? 0) >= n);
  }

  private pay(cost: [ResType, number][]) {
    for (const [t, n] of cost) this.setStore(RES_CODE[t], (this.store[RES_CODE[t]] ?? 0) - n);
  }

  private setStore(code: string, n: number) {
    if (n > 0) this.store[code] = n;
    else delete this.store[code];
    this.dirty = true;
    this.emit('G', code, Math.max(0, n));
  }

  /**
   * Взаємодія з будівлею (кнопка біля неї): `[siteId, op, a?, b?]`. Склад: D/d/t/f; дім: r; будь-яка збудована: g (рівень);
   * кузня: k (інструмент a). Усе в одному тіку кімнати - два гравці не можуть продублювати ресурс.
   */
  use(uid: string, siteId: unknown, op: unknown, a?: unknown, b?: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0) return 'bad';
    if (typeof siteId !== 'number' || !Number.isInteger(siteId) || siteId < 0 || siteId >= SITES.length || typeof op !== 'string') return 'bad';
    const def = SITES[siteId];
    const st = this.sites[siteId];
    if (!st.built) return 'locked';
    if (Math.hypot(def.x - p.x, def.y - p.y) > this.reach(siteId) + 20) return 'far';
    switch (op) {
      case 'D':
      case 'd':
        return def.type === 'storage' ? this.putToStore(p, op === 'd' ? a : undefined) : 'bad';
      case 't':
      case 'f':
        return def.type === 'storage' ? this.takeFromStore(p, a, op === 't' ? b : Infinity) : 'bad';
      case 'r':
        return def.type === 'house' ? this.rest(p) : 'bad';
      case 'g':
        return this.upgradeSite(siteId);
      case 'k':
        return def.type === 'forge' ? this.upgradeTool(a) : 'bad';
      case 'x':
        return def.type === 'market' ? this.trade(a, b) : 'bad';
      default:
        return 'bad';
    }
  }

  private codeUnlocked(code: unknown): code is string {
    return typeof code === 'string' && code in STORE_RES && STORE_RES[code].unlockChapter <= this.chapter;
  }

  private putToStore(p: Player, only?: unknown): UseResult {
    if (only !== undefined && !this.codeUnlocked(only)) return 'bad';
    if (p.carry.length === 0) return 'none';
    const cap = this.storeCap();
    let total = this.storeTotal();
    const touched = new Set<string>();
    const keep: string[] = [];
    for (const c of p.carry) {
      if ((only === undefined || c === only) && this.codeUnlocked(c) && total < cap) {
        this.store[c] = (this.store[c] ?? 0) + 1;
        total++;
        touched.add(c);
        if (c in FRUIT_HEAL) {
          this.stats.dep++;
          this.statsDirty = true;
        }
      } else keep.push(c);
    }
    if (touched.size === 0) return only !== undefined && !p.carry.includes(only as string) ? 'none' : 'cap';
    p.carry = keep;
    this.dirty = true;
    this.posDirty = true;
    for (const c of touched) this.emit('G', c, this.store[c]);
    return 'ok';
  }

  private takeFromStore(p: Player, code: unknown, want: unknown): UseResult {
    if (typeof code !== 'string' || !(code in STORE_RES)) return 'bad';
    if (!this.codeUnlocked(code)) return 'locked';
    if (typeof want !== 'number' || Number.isNaN(want) || want < 1) return 'bad';
    const have = this.store[code] ?? 0;
    if (have <= 0) return 'none';
    const room = this.capacity() - p.carry.length;
    if (room <= 0) return 'cap';
    const n = Math.min(have, room, Math.floor(want));
    for (let i = 0; i < n; i++) p.carry.push(code);
    this.setStore(code, have - n);
    this.posDirty = true;
    return 'ok';
  }

  private rest(p: Player): UseResult {
    if (this.time < p.restAt) return 'cooldown';
    if (p.hp >= KINGDOM.player.maxHp) return 'bad';
    p.hp = KINGDOM.player.maxHp;
    p.restAt = this.time + HOUSE_REST_COOLDOWN_MS;
    this.dirty = true;
    this.posDirty = true;
    this.emit('H', this.slotIndex(p), p.hp);
    return 'ok';
  }

  /** Обмен на рынке `[site, 'x', from, to?]`: `a` = `${from}${to}` двумя символами, `b` = число партий. Оплата и получение - через общий склад, атомарно. */
  private trade(pair: unknown, lotsRaw: unknown): UseResult {
    if (typeof pair !== 'string' || pair.length !== 2 || typeof lotsRaw !== 'number' || !Number.isInteger(lotsRaw)) return 'bad';
    const from = pair[0];
    const to = pair[1];
    const lots = lotsRaw;
    if (lots < 1 || lots > MARKET.maxLots || !MARKET_CODES.includes(from) || !MARKET_CODES.includes(to) || from === to) return 'bad';
    if (!this.codeUnlocked(from) || !this.codeUnlocked(to)) return 'locked';
    const give = MARKET.lot * lots;
    const get = marketGet(from, to, lots);
    if (get < 1) return 'bad';
    if ((this.store[from] ?? 0) < give) return 'poor';
    // склад не должен переполниться: отдаём give штук, получаем get
    if (this.storeTotal() - give + get > this.storeCap()) return 'cap';
    this.setStore(from, (this.store[from] ?? 0) - give);
    this.setStore(to, (this.store[to] ?? 0) + get);
    this.stats.trade++;
    this.statsDirty = true;
    return 'ok';
  }

  /** Съесть плод из рюкзака: лечит. Возвращает bad (не плод/здоровье полное), none (нет такого плода). */
  eat(uid: string, code: unknown): UseResult {
    const p = this.players[this.slotOf(uid)];
    if (!p || !p.online || p.deadUntil > 0 || typeof code !== 'string' || !(code in FRUIT_HEAL)) return 'bad';
    const i = p.carry.lastIndexOf(code);
    if (i < 0) return 'none';
    if (p.hp >= KINGDOM.player.maxHp) return 'bad';
    p.carry.splice(i, 1);
    p.hp = Math.min(KINGDOM.player.maxHp, p.hp + FRUIT_HEAL[code]);
    this.dirty = true;
    this.posDirty = true;
    this.emit('H', this.slotIndex(p), p.hp);
    return 'ok';
  }

  private upgradeSite(id: number): UseResult {
    const def = SITES[id];
    const st = this.sites[id];
    if (def.type === 'market') return 'bad';
    if (this.chapter <= def.chapter) return 'locked';
    if (st.level >= MAX_LEVEL) return 'bad';
    const cost = this.priced(upgradeCost(def, st.level + 1));
    if (!this.canPay(cost)) return 'poor';
    const capBefore = this.capacity();
    this.pay(cost);
    st.level++;
    this.syncHomes();
    this.emit('U', id, st.level);
    this.emitCap(capBefore);
    this.signals.push({ kind: 'built', siteId: id });
    return 'ok';
  }

  private upgradeTool(tool: unknown): UseResult {
    if (typeof tool !== 'number' || !Number.isInteger(tool) || tool < 0 || tool >= TOOL_COUNT) return 'bad';
    const lvl = this.tools[tool];
    if (lvl >= TOOLS.maxLevel) return 'bad';
    const cost = this.costOfTool(tool, lvl + 1);
    if (!this.canPay(cost)) return 'poor';
    const capBefore = this.capacity();
    this.pay(cost);
    this.tools[tool] = lvl + 1;
    this.dirty = true;
    this.emit('K', tool, lvl + 1);
    this.emitCap(capBefore);
    return 'ok';
  }

  private stepWolves(dt: number, T: number) {
    const W = KINGDOM.wolf;
    const online = this.players.filter((p) => p.online);
    for (const w of [...this.wolves]) {
      if (!w.boss && T - w.born > W.lifetimeMs) {
        this.wolves = this.wolves.filter((x) => x !== w);
        this.emit('k', w.id, 0);
        continue;
      }
      // ціль: найближча онлайн-овечка, що не оглушена (оглушену в спокої не добиваємо)
      let target: Player | null = null;
      let bestD: number = W.aggroRange;
      for (const p of online) {
        if (T < p.stunUntil || p.deadUntil > 0) continue;
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        if (d < bestD) {
          bestD = d;
          target = p;
        }
      }
      if (!target) continue;
      const dx = target.x - w.x;
      const dy = target.y - w.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > w.biteRange * 0.8) {
        const step = Math.min(d, w.speed * (dt / 1000));
        [w.x, w.y] = moveWithin(this.walk, w.x, w.y, w.x + (dx / d) * step, w.y + (dy / d) * step);
      }
      if (d <= w.biteRange && T >= w.bitesAt) this.bite(w, target, T);
    }
  }

  private bite(w: Wolf, p: Player, T: number) {
    const C = KINGDOM.player;
    w.bitesAt = T + KINGDOM.wolf.biteCooldownMs;
    if (p.deadUntil > 0) return;
    p.hp = Math.max(0, p.hp - C.biteDamage);
    p.hurtAt = T;
    p.regenAt = T + C.regenCalmMs;
    this.dirty = true;
    this.posDirty = true;
    this.emit('b', this.slotIndex(p), w.id);
    if (p.hp === 0) {
      // смерть: ресурсы теряются, оживёт на точке появи
      p.carry = [];
      p.pw = 0;
      p.deadUntil = T + C.respawnMs;
      this.emit('D', this.slotIndex(p));
      return;
    }
    p.stunUntil = T + C.biteStunMs;
    p.carry.length = Math.max(0, p.carry.length - C.biteLoss * (w.boss ? 2 : 1));
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    [p.x, p.y] = moveWithin(this.walk, p.x, p.y, p.x + (dx / d) * C.biteKnockback, p.y + (dy / d) * C.biteKnockback);
    this.dirty = true;
    this.posDirty = true;
  }

  /** Оживання: точка появи, повне здоров'я, порожній рюкзак. */
  private respawn(p: Player) {
    const slot = this.slotIndex(p);
    p.deadUntil = 0;
    p.hp = KINGDOM.player.maxHp;
    p.carry = [];
    p.stunUntil = 0;
    p.pw = 0;
    p.x = SPAWN.x + (slot === 0 ? -40 : 40);
    p.y = SPAWN.y;
    this.dirty = true;
    this.posDirty = true;
    this.emit('R', slot);
  }

  /** Хвиля глави: останній запис waves із fromChapter <= глава. */
  private wave() {
    const ws = KINGDOM.wolf.waves;
    let cur: (typeof ws)[number] = ws[0];
    for (const w of ws) if (w.fromChapter <= this.chapter) cur = w;
    return cur;
  }

  /** Де з'являються вовки: на території випадкової онлайн-овечки (база - краї світу). */
  private spawnPoint(): { x: number; y: number } {
    const online = this.players.filter((p) => p.online);
    const who = online.length ? online[Math.floor(this.rand() * online.length) % online.length] : null;
    const t = who ? territoryAt(who.x, who.y) : 0;
    const list = TERRITORIES[t].spawns.length ? TERRITORIES[t].spawns : WOLF_SPAWNS;
    return list[Math.floor(this.rand() * list.length) % list.length];
  }

  private addWolf(x: number, y: number, T: number, boss: boolean): Wolf {
    const W = KINGDOM.wolf;
    // стеля активних ворогів: найстаршого звичайного прибираємо
    while (this.wolves.length >= W.hardMax) {
      const old = this.wolves.find((w) => !w.boss);
      if (!old) break;
      this.wolves = this.wolves.filter((w) => w !== old);
      this.emit('k', old.id, 0);
    }
    const w: Wolf = {
      id: this.nextWolfId++,
      x,
      y,
      hp: boss ? (this.solo ? Math.ceil(BOSS.hp * SOLO.bossHpMul) : BOSS.hp) : W.hp,
      born: T,
      bitesAt: T + 800,
      boss,
      speed: boss ? BOSS.speed : W.speed,
      biteRange: boss ? BOSS.biteRange : W.biteRange,
    };
    this.wolves.push(w);
    this.emit('W', w.id, Math.round(x), Math.round(y), w.hp, boss ? 1 : 0);
    return w;
  }

  private spawnWolves(T: number) {
    const W = KINGDOM.wolf;
    if (T < this.nextWolfAt) return;
    const wave = this.wave();
    this.nextWolfAt = T + (this.solo ? wave.everyMs * SOLO.wolfEveryMul : wave.everyMs);
    const maxNow = this.solo ? Math.max(1, Math.ceil(wave.max * SOLO.wolfMaxMul)) : wave.max;
    const room = Math.min(maxNow, W.hardMax) - this.wolves.length;
    for (let i = 0; i < Math.min(wave.count, room); i++) {
      const s = this.spawnPoint();
      this.addWolf(s.x + i * 24, s.y + i * 16, T, false);
    }
  }

  /** Фінал: коли замок стоїть, а вожака ще не вбито й не видно - вожак із двома вовками-охоронцями. */
  private spawnBoss(T: number) {
    if (this.chapter !== BOSS_CHAPTER || !this.built(CASTLE_SITE) || this.stats.boss > 0) return;
    if (this.wolves.some((w) => w.boss)) return;
    const s = WOLF_SPAWNS[Math.floor(this.rand() * WOLF_SPAWNS.length) % WOLF_SPAWNS.length];
    this.addWolf(s.x, s.y, T, true);
    for (let i = 0; i < (this.solo ? SOLO.bossEscorts : BOSS.escorts); i++) this.addWolf(s.x + 40 * (i + 1), s.y + 30, T, false);
  }

  goalHave(g: GoalDef): number {
    switch (g.kind) {
      case 'build':
        return this.built(g.site) ? 1 : 0;
      case 'gather':
        return this.stats[g.res];
      case 'kills':
        return this.stats.kills;
      case 'deposit':
        return this.stats.dep;
      case 'level':
        return this.built(g.site) ? this.sites[g.site].level : 0;
      case 'pop':
        return this.residents.length;
      case 'grown':
        return this.stats.grown;
      case 'trade':
        return this.stats.trade;
      case 'stock':
        return this.storeTotal();
      case 'tool':
        return this.tools[g.tool] ?? 0;
      default:
        return this.stats.boss > 0 ? 1 : 0;
    }
  }

  goalNeed(g: GoalDef): number {
    switch (g.kind) {
      case 'gather':
      case 'kills':
      case 'deposit':
      case 'pop':
      case 'grown':
      case 'trade':
      case 'stock':
        return scaled(g.need, this.solo);
      case 'level':
      case 'tool':
        return g.level;
      default:
        return 1;
    }
  }

  /**
   * Глава завершена, коли виконано всі цілі: нагорода (сигнал для менеджера), перехід на наступну главу, нова територія.
   * Кілька глав поспіль, якщо цілі вже виконані (напр. побудовано заздалегідь).
   */
  private checkChapters() {
    while (this.chapter <= CHAPTERS.length) {
      const def = CHAPTERS[this.chapter - 1];
      if (!def.goals.every((g) => this.goalHave(g) >= this.goalNeed(g))) return;
      const finished = this.chapter;
      this.done.add(finished);
      this.rewardees[finished] = this.players.map((p) => p.uid);
      this.setChapter(finished + 1);
      Object.assign(this.stats, { w: 0, s: 0, f: 0, i: 0, kills: 0, a: 0, p: 0, b: 0, dep: 0, trade: 0, grown: 0 });
      this.statsDirty = true;
      this.statsAt = -1e9;
      this.dirty = true;
      this.emit('C', this.chapter);
      this.signals.push({ kind: 'chapter', chapter: finished });
    }
  }

  private flushStats(T: number) {
    if (!this.statsDirty || T - this.statsAt < STATS_EVERY_MS) return;
    this.statsDirty = false;
    this.statsAt = T;
    this.emit('S', ...this.statsRow());
  }

  private statsRow(): number[] {
    const s = this.stats;
    return [s.w, s.s, s.f, s.i, s.kills, s.boss, s.a, s.p, s.b, s.dep, s.trade, s.grown];
  }

  /**
   * Знімок для обох клієнтів. null - нічого не змінилось (ніхто не рухався, подій нема) і keepalive ще не настав.
   * Події (`e`) віддаються й очищуються тут.
   */
  snapshot(): Snapshot | null {
    const moving = this.players.some((p) => p.online && p.pw > 0 && this.time >= p.stunUntil);
    const active = moving || this.wolves.length > 0 || this.events.length > 0 || this.lastMoving !== moving;
    this.lastMoving = moving;
    if (!active && this.time - this.lastSentAt < KINGDOM.keepaliveMs) return null;
    this.lastSentAt = this.time;
    const snap: Snapshot = {
      t: this.tick,
      p: this.players.map((p, i) => [
        i,
        Math.round(p.x),
        Math.round(p.y),
        Math.round(((p.ang * 180) / Math.PI + 360) % 360),
        p.pw > 0 && this.time >= p.stunUntil ? 1 : 0,
        p.online ? 1 : 0,
        p.carry.join(''),
        this.time < p.stunUntil ? 1 : 0,
        p.armed ? 1 : 0,
        p.hp,
      ]),
      w: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp, w.boss ? 1 : 0]),
    };
    if (this.events.length) {
      snap.e = this.events;
      this.events = [];
    }
    return snap;
  }

  /** Повний стан для входу (welcome): клієнт будує карту за seed і накладає ці зміни. */
  welcome(uid: string) {
    return {
      v: KINGDOM.mapVersion,
      seed: this.seed,
      world: KINGDOM.world,
      tickHz: KINGDOM.tickHz,
      you: this.slotOf(uid),
      mode: this.mode,
      chapter: this.chapter,
      cap: this.capacity(),
      store: { ...this.store },
      storeCap: this.storeCap(),
      tools: [...this.tools],
      speed: KINGDOM.player.speed,
      players: this.players.map((p, i) => ({ i, name: p.name, skin: p.skin, online: p.online })),
      nodes: this.res
        .map((left, i) => [i, left] as [number, number])
        .filter(([i, left]) => left !== nodeMax(this.map.nodes[i].kind)),
      sites: this.sites.map((s, id) => ({ id, have: s.have, built: s.built, level: s.level, stock: s.stock })),
      stats: this.statsRow(),
      residents: this.residents.map((r) => [r.id, r.kid ? 1 : 0, r.home, r.st]),
      popCap: this.popCap(),
      snap: this.fullPositions(),
      wolves: this.wolves.map((w) => [w.id, Math.round(w.x), Math.round(w.y), w.hp, w.boss ? 1 : 0]),
    };
  }

  private fullPositions() {
    return this.players.map((p, i) => [
      i,
      Math.round(p.x),
      Math.round(p.y),
      Math.round(((p.ang * 180) / Math.PI + 360) % 360),
      0,
      p.online ? 1 : 0,
      p.carry.join(''),
      this.time < p.stunUntil ? 1 : 0,
      p.armed ? 1 : 0,
      p.hp,
    ]);
  }
}
