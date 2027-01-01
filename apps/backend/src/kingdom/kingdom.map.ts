import { interiorWalk } from './kingdom.interior';
import { SHIP } from './kingdom.block2';
import { BAY, MOVED_SITE_SPOTS, BOAT_CLEARANCE, CART, FOREST, GARDEN_BED_POS, GARDEN_SITE, LEGACY_BED_POS, FORT, FOX_PIER, KINGDOM, LAIRS, LANDING, LANDINGS, NAV, PIER, RIVER, SITES, SOLID_RADIUS, SPAWN, SECRET, TERRITORIES, TOWNHALL_CLEAR, nearSecretPath, WINGS, WOLF_SPAWNS, type Landing, type Rect } from './kingdom.config';

/**
 * Детермінована карта за seed. ВАЖЛИВО: файл дзеркальний до `apps/web/src/components/KingdomGame/kingdomMap.ts`,
 * обидва мають однаковий золотий хеш у тестах. Лише цілі операції й `Math.imul`, жодного `Math.random`.
 */
export type NodeKind = 'tree' | 'rock' | 'bush' | 'ore' | 'apple' | 'pear' | 'berry';

/** Скільки вузлів початкового острова було в MVP: їхні індекси й координати НЕЗМІННІ (збережені королівства посилаються на індекс). */
export const LEGACY_NODE_COUNT = 58;

export interface MapNode {
  kind: NodeKind;
  x: number;
  y: number;
  /** Територія вузла (0 - початковий острів). Вузол чужої, ще закритої території недоступний. */
  t: number;
  /** Вузол прибрано: він стоїть біля майданчика, доданого після MVP (дерево/камінь там не росте). */
  cleared?: boolean;
}

export interface GameMap {
  seed: number;
  nodes: MapNode[];
  /** Сколько узлов даёт сама генерация; дальше идут добавочные: их место назначает сервер. */
  base: number;
}

/** mulberry32: маленький швидкий PRNG, однаковий результат на будь-якій платформі. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Добавочные деревья и камни `[территория, вид, штук]`: баланс плотности. Индексы идут строго после старых узлов.
 * До назначения места узел выключен (`cleared`): место выбирает и присылает сервер. Новые строки - только в конец.
 */
export const EXTRA_NODES: readonly (readonly [number, NodeKind, number])[] = [
  [0, 'rock', 14],
  [0, 'tree', 6],
  [1, 'rock', 4],
  [2, 'rock', 3],
  [4, 'rock', 3],
];

const MARGIN = 90;
const TREES = 44;
const ROCKS = 14;

/** Лесная тропа главы 23 (от моста к пещере): деревья на ней не растут. */
export const FOREST_TRAIL: readonly (readonly [number, number])[] = [[1500, 3480], [1500, 3560], [1430, 3700], [1570, 3820], [1540, 3900], [1540, 3990]];
function nearTrail(x: number, y: number, r: number): boolean {
  for (let i = 0; i + 1 < FOREST_TRAIL.length; i++) {
    const [ax, ay] = FOREST_TRAIL[i];
    const [bx, by] = FOREST_TRAIL[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < r) return true;
  }
  return false;
}

/** Нова територія: подалі від майданчиків, кінця мосту й інших вузлів. */
function farNew(x: number, y: number, nodes: MapNode[], terr: number): boolean {
  if (terr === FOREST.territory && (nearTrail(x, y, 64) || Math.hypot(x - FOREST.cave.x, y - FOREST.cave.y) < 170)) return false;
  // оружейная, аптека и плавильня не участвуют: иначе сдвинулись бы узлы уже созданных королевств (её площадку расчищаем после генерации)
  for (const s of SITES) if (s.type !== 'armory' && s.type !== 'apothecary' && s.type !== 'smelter' && s.territory === terr && Math.hypot(x - s.x, y - s.y) < 105) return false;
  // логово волков держим открытым: рядом нет деревьев и камней
  for (const L of LAIRS) if (L.territory === terr && Math.hypot(x - L.x, y - L.y) < 170) return false;
  const T = TERRITORIES[terr];
  if (T.bridge) {
    const b = T.bridge.rect;
    if (x > b.x0 - 100 && x < b.x1 + 100 && y > b.y0 - 100 && y < b.y1 + 100) return false;
  }
  for (const n of nodes) if (n.t === terr && Math.hypot(x - n.x, y - n.y) < 48) return false;
  return true;
}

function far(x: number, y: number, nodes: MapNode[], minNode: number): boolean {
  if (Math.hypot(x - SPAWN.x, y - SPAWN.y) < 130) return false;
  // ТІЛЬКИ два майданчики з MVP: інакше зміниться вже згенерована карта збережених королівств
  for (const s of SITES.slice(0, 2)) if (Math.hypot(x - s.x, y - s.y) < 120) return false;
  for (const w of WOLF_SPAWNS) if (Math.hypot(x - w.x, y - w.y) < 110) return false;
  for (const n of nodes) if (Math.hypot(x - n.x, y - n.y) < minNode) return false;
  return true;
}

/** Ліс - кущами навколо центрів-кластерів, каміння - ближче до країв. Порядок вузлів стабільний (індекс = id вузла). */
export function generateMap(seed: number): GameMap {
  const r = rng(seed ^ 0x9e3779b9);
  const W = KINGDOM.world;
  const nodes: MapNode[] = [];
  const place = (kind: NodeKind, count: number, centers: { x: number; y: number }[], spread: number, minGap: number) => {
    let guard = 0;
    while (count > 0 && guard++ < 4000) {
      const c = centers[Math.floor(r() * centers.length)];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread;
      const x = Math.round(c.x + Math.cos(a) * d);
      const y = Math.round(c.y + Math.sin(a) * d);
      if (x < MARGIN || y < MARGIN || x > W - MARGIN || y > W - MARGIN) continue;
      if (!far(x, y, nodes, minGap)) continue;
      nodes.push({ kind, x, y, t: 0 });
      count--;
    }
  };
  const centers = (n: number, minR: number, maxR: number) => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = minR + r() * (maxR - minR);
      out.push({ x: SPAWN.x + Math.cos(a) * d, y: SPAWN.y + Math.sin(a) * d });
    }
    return out;
  };
  place('tree', TREES, centers(6, 230, 560), 150, 46);
  place('rock', ROCKS, centers(3, 330, 600), 90, 52);
  // старі вузли біля нових майданчиків початкового острова прибираємо (дерево не повинно стояти на будівлі)
  for (const n of nodes) {
    for (const s of SITES.slice(2)) {
      if (s.territory === 0 && Math.hypot(n.x - s.x, n.y - s.y) < 110) n.cleared = true;
    }
    for (const s of MOVED_SITE_SPOTS) if (Math.hypot(n.x - s.x, n.y - s.y) < 110) n.cleared = true;
  }
  // нові території: окремий потік випадкових чисел на територію, додаємо ПІСЛЯ старих вузлів (індекси старих не рухаються)
  const NODE_PLAN: Record<number, [NodeKind, number][]> = {
    1: [['tree', 22]],
    2: [['bush', 14], ['tree', 6]],
    3: [['rock', 11], ['ore', 10]],
    4: [['apple', 8], ['pear', 7], ['berry', 9]],
    5: [['tree', 26], ['rock', 6], ['ore', 5]],
    6: [['rock', 10], ['ore', 8], ['tree', 6]],
    // густой лес (глава 23): деревья плотно, немного кустов и камней; тропа и пещера очищаются farNew
    8: [['tree', 70], ['bush', 8], ['rock', 8], ['berry', 6]],
  };
  for (const terr of TERRITORIES.slice(1)) {
    const rr = rng(seed ^ (0x1000 + terr.id * 7919));
    for (const [kind, count] of NODE_PLAN[terr.id] ?? []) {
      let left = count;
      let guard = 0;
      while (left > 0 && guard++ < 4000) {
        const x = Math.round(terr.rect.x0 + 70 + rr() * (terr.rect.x1 - terr.rect.x0 - 140));
        const y = Math.round(terr.rect.y0 + 70 + rr() * (terr.rect.y1 - terr.rect.y0 - 140));
        if (!farNew(x, y, nodes, terr.id)) continue;
        nodes.push({ kind, x, y, t: terr.id });
        left--;
      }
    }
  }
  // площадки оружейной и аптекарской лавки: узлы под ней просто выключаем (существующие индексы и позиции не меняются)
  for (const s of SITES) {
    if (s.type !== 'armory' && s.type !== 'apothecary' && s.type !== 'smelter') continue;
    for (const n of nodes) if (n.t === s.territory && Math.hypot(n.x - s.x, n.y - s.y) < 105) n.cleared = true;
  }
  // Грядки огорода на всех уровнях: деревья и камни под ними выключаем (только флаг, как у ратуши; индексы и позиции узлов те же)
  if (SITES[GARDEN_SITE].territory === 0) {
    for (const n of nodes) {
      if (n.t === 0 && (GARDEN_BED_POS.some((b) => Math.hypot(n.x - b.x, n.y - b.y) < 48) || LEGACY_BED_POS.some((b) => Math.hypot(n.x - b.x, n.y - b.y) < 48))) n.cleared = true;
    }
  }
  // Великая ратуша большая: расчищаем площадь вокруг неё (тоже только флаг, индексы и позиции узлов не меняются)
  for (const s of SITES) {
    if (s.type !== 'townhall') continue;
    for (const n of nodes) if (n.t === s.territory && Math.hypot(n.x - s.x, n.y - s.y) < TOWNHALL_CLEAR) n.cleared = true;
  }
  // Секретные врата и объекты-ключи: узлы вокруг расчищаются (только флаг, индексы и позиции не меняются)
  for (const n of nodes) {
    if (n.t === SECRET.gate.territory && (Math.hypot(n.x - SECRET.gate.x, n.y - SECRET.gate.y) < SECRET.clear.gate || nearSecretPath(n.x, n.y))) n.cleared = true;
    for (const o of [SECRET.tree, SECRET.rock]) if (n.t === o.territory && Math.hypot(n.x - o.x, n.y - o.y) < SECRET.clear.object) n.cleared = true;
  }
  const base = nodes.length;
  for (const [t, kind, count] of EXTRA_NODES) {
    const R = TERRITORIES[t].rect;
    for (let i = 0; i < count; i++) nodes.push({ kind, x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2, t, cleared: true });
  }
  return { seed, nodes, base };
}

/** Контрольна сума карти (для золотого тесту: сервер і клієнт повинні збігатись). */
export function mapHash(m: GameMap, count = m.base): number {
  let h = 2166136261;
  for (const n of m.nodes.slice(0, count)) {
    for (const v of [n.kind === 'tree' ? 1 : 2, n.x, n.y]) {
      h = Math.imul(h ^ (v & 0xffff), 16777619) >>> 0;
    }
  }
  return h >>> 0;
}

/** Прямокутники, де можна ходити на відкритих територіях (острів - з відступом від краю, міст - вузька смуга з перекриттям). */
/** Корпус корабля на стапеле: сквозь него не пройти (ходят вдоль бортов и вокруг кормы). */
export function shipSlipRect(): Rect {
  const hb = SHIP.beam / 2 + 2;
  return { x0: SHIP.slip.cx - hb, x1: SHIP.slip.cx + hb, y0: SHIP.slip.y0 + 8, y1: SHIP.slip.y0 + SHIP.len - 8 };
}

let deckLocalCache: Rect[] | null = null;
/** Проходимая палуба в координатах корабля (x = v поперёк, y = u вдоль от кормы): полосы по таблице минус каюта, мачты, штурвал, люк и шпиль. Шов с нахлёстом 1. */
export function shipDeckLocal(): Rect[] {
  if (deckLocalCache) return deckLocalCache;
  const D = SHIP.deck;
  const out: Rect[] = [];
  // кормовая часть до u = step скрыта каютой: проходимая палуба начинается со второй полосы
  for (let i = 1; i + 1 < D.half.length; i++) {
    const h = Math.min(D.half[i], D.half[i + 1]);
    if (h < 12) continue;
    let pieces: Rect[] = [{ x0: -h, x1: h, y0: i * D.step, y1: (i + 1) * D.step + 1 }];
    for (const b of D.blocks) {
      const block: Rect = { x0: b[0], y0: b[1], x1: b[2], y1: b[3] };
      pieces = pieces.flatMap((r) => subtractRect(r, block));
    }
    out.push(...pieces);
  }
  deckLocalCache = out;
  return out;
}

/** Палуба корабля у причала (мир) и, если трап опущен, сам трап. */
export function shipDeckRects(ramp = true): Rect[] {
  const { cx, y0 } = SHIP.berth;
  const out: Rect[] = shipDeckLocal().map((r) => ({ x0: cx + r.x0, x1: cx + r.x1, y0: y0 + r.y0, y1: y0 + r.y1 }));
  if (ramp) {
    const R = SHIP.deck.ramp;
    out.push({ x0: R.x0, x1: R.x1, y0: y0 + R.u - R.hw, y1: y0 + R.u + R.hw });
  }
  return out;
}

/** Точка на палубе (v поперёк, u от кормы) -> мир, для корабля с центром (px, py) и курсом h (рад; носом по +y курс π/2). */
export function deckToWorld(px: number, py: number, h: number, v: number, u: number): [number, number] {
  const uc = u - SHIP.len / 2;
  return [px + v * Math.sin(h) + uc * Math.cos(h), py - v * Math.cos(h) + uc * Math.sin(h)];
}

/** Обратное: точка мира -> (v, u) корабля. */
export function worldToDeck(px: number, py: number, h: number, x: number, y: number): [number, number] {
  const dx = x - px;
  const dy = y - py;
  return [dx * Math.sin(h) - dy * Math.cos(h), dx * Math.cos(h) + dy * Math.sin(h) + SHIP.len / 2];
}

export function walkRects(chapter: number, pier = false, gate = false, zones: readonly (readonly number[])[] = [], bigPier = false, shipSlip = false, shipDeck: 0 | 1 | 2 = 0): Rect[] {
  const B = KINGDOM.player.border;
  const out: Rect[] = [];
  for (const t of TERRITORIES) {
    if (t.chapter > chapter) continue;
    if (t.id === FORT.territory) {
      // крепость: внешний двор всегда, главный двор и проход - только при открытых воротах (стена между дворами)
      out.push({ ...FORT.yard });
      if (gate) out.push({ ...FORT.court }, { x0: FORT.gate.x - FORT.gate.half, x1: FORT.gate.x + FORT.gate.half, y0: FORT.yard.y1 - 10, y1: FORT.court.y0 + 10 });
    } else {
      const I = t.inset ?? B;
      out.push({ x0: t.rect.x0 + I, y0: t.rect.y0 + I, x1: t.rect.x1 - I, y1: t.rect.y1 - I });
    }
    if (t.bridge) {
      const r = t.bridge.rect;
      const along = Math.max(60, (t.inset ?? B) + 14);
      const cross = 24;
      out.push(
        t.bridge.axis === 'x'
          ? { x0: r.x0 - along, x1: r.x1 + along, y0: r.y0 + cross, y1: r.y1 - cross }
          : { y0: r.y0 - along, y1: r.y1 + along, x0: r.x0 + cross, x1: r.x1 - cross },
      );
    }
  }
  // причал: узкий настил от берега в воду (перекрывается с островом, чтобы переход был непрерывным)
  if (pier) out.push(pierWalk(PIER));
  if (chapter >= TERRITORIES[FOX_PIER.territory].chapter) out.push(pierWalk(FOX_PIER));
  // большой причал бухты: настил появляется, когда причал построен
  if (bigPier && chapter >= BAY.chapter) out.push(pierWalk(BAY.pier));
  // палуба и трап корабля, стоящего у большого причала
  if (shipDeck && chapter >= BAY.chapter) out.push(...shipDeckRects(shipDeck === 2));
  for (const l of openLandings(chapter)) out.push(landingGeom(l).walk);
  // интерьерные зоны (шахта, храм): открытые участки, далеко за пределами карты
  out.push(...interiorWalk(chapter, zones));
  if (shipSlip && chapter >= BAY.chapter) {
    const hull = shipSlipRect();
    return out.flatMap((r) => subtractRect(r, hull));
  }
  return out;
}

export const riverOpen = (chapter: number): boolean => chapter >= RIVER.chapter;

const inflate = (r: Rect, d: number): Rect => ({ x0: r.x0 - d, y0: r.y0 - d, x1: r.x1 + d, y1: r.y1 + d });

/** Прямоугольник r без прямоугольника s: до четырёх кусков. */
function subtractRect(r: Rect, s: Rect): Rect[] {
  if (s.x0 >= r.x1 || s.x1 <= r.x0 || s.y0 >= r.y1 || s.y1 <= r.y0) return [r];
  const out: Rect[] = [];
  if (s.y0 > r.y0) out.push({ x0: r.x0, y0: r.y0, x1: r.x1, y1: s.y0 });
  if (s.y1 < r.y1) out.push({ x0: r.x0, y0: s.y1, x1: r.x1, y1: r.y1 });
  const y0 = Math.max(r.y0, s.y0);
  const y1 = Math.min(r.y1, s.y1);
  if (s.x0 > r.x0) out.push({ x0: r.x0, y0, x1: s.x0, y1 });
  if (s.x1 < r.x1) out.push({ x0: s.x1, y0, x1: r.x1, y1 });
  return out;
}

const riverCache = new Map<number, Rect[]>();

/**
 * Вода разлива для главы: полоса `halo` вокруг каждого открытого острова минус все острова (открытые и закрытые), чтобы лодки не
 * доплывали до закрытых территорий. Пусто, пока река не разлилась. Мосты остаются в воде (препятствие для лодок - в `boatObstacles`).
 */
export function riverRects(chapter: number): Rect[] {
  if (!riverOpen(chapter)) return [];
  const key = Math.min(chapter, TERRITORIES.reduce((m, t) => Math.max(m, t.chapter), 0));
  const cached = riverCache.get(key);
  if (cached) return cached;
  let parts: Rect[] = [];
  for (const t of TERRITORIES) if (t.chapter <= key) parts.push(inflate(t.rect, RIVER.halo));
  // глубокая вода перед бухтой: место для разворота и швартовки большого корабля
  if (key >= BAY.chapter) parts.push({ ...BAY.basin });
  for (const t of TERRITORIES) parts = parts.flatMap((r) => subtractRect(r, t.rect));
  riverCache.set(key, parts);
  return parts;
}

/** Всё, во что может упереться большой корабль: острова, мосты, причалы. Остальное внутри `SEA` - открытая вода. */
export function shipLand(chapter: number, dockBuilt: boolean): Rect[] {
  const out: Rect[] = [];
  for (const t of TERRITORIES) {
    if (t.chapter > chapter) continue;
    out.push(t.rect);
    if (t.bridge) out.push(inflate(t.bridge.rect, RIVER.bridgeClear));
  }
  for (const l of openLandings(chapter)) out.push(landingGeom(l).deck);
  const piers = [BAY.pier, ...(dockBuilt ? [PIER] : []), ...(chapter >= TERRITORIES[FOX_PIER.territory].chapter ? [FOX_PIER] : [])];
  for (const p of piers) out.push({ x0: p.x - p.half, x1: p.x + p.half, y0: p.y0, y1: p.y1 });
  return out;
}

/** Точка в воде: старое русло или разлив (по главе). */
export function inWater(chapter: number, x: number, y: number): boolean {
  return insideRects(x, y, NAV) || insideRects(x, y, riverRects(chapter));
}

/** Ближайшая точка воды (старое русло и разлив) и расстояние до неё. */
export function nearestWater(chapter: number, x: number, y: number): { x: number; y: number; d: number } {
  let best = { x, y, d: Infinity };
  for (const list of [NAV, riverRects(chapter)]) {
    for (const r of list) {
      const cx = Math.max(r.x0, Math.min(r.x1, x));
      const cy = Math.max(r.y0, Math.min(r.y1, y));
      const d = Math.hypot(cx - x, cy - y);
      if (d < best.d) best = { x: cx, y: cy, d };
    }
  }
  return best;
}

/** Части мини-причала: настил (для лодок и рисования), проходимая полоса, проём в заборе. */
export function landingGeom(l: Landing): { deck: Rect; walk: Rect; gap: [number, number]; dir: [number, number]; tip: { x: number; y: number } } {
  const R = TERRITORIES[l.territory].rect;
  const B = KINGDOM.player.border;
  const { len, half, walkHalf } = LANDING;
  const into = B + 6;
  let deck: Rect;
  let walk: Rect;
  let dir: [number, number];
  let tip: { x: number; y: number };
  if (l.edge === 'e') {
    deck = { x0: R.x1 - 12, x1: R.x1 + len, y0: l.at - half, y1: l.at + half };
    walk = { x0: R.x1 - into, x1: R.x1 + len, y0: l.at - walkHalf, y1: l.at + walkHalf };
    dir = [1, 0];
    tip = { x: R.x1 + len, y: l.at };
  } else if (l.edge === 'w') {
    deck = { x0: R.x0 - len, x1: R.x0 + 12, y0: l.at - half, y1: l.at + half };
    walk = { x0: R.x0 - len, x1: R.x0 + into, y0: l.at - walkHalf, y1: l.at + walkHalf };
    dir = [-1, 0];
    tip = { x: R.x0 - len, y: l.at };
  } else if (l.edge === 's') {
    deck = { y0: R.y1 - 12, y1: R.y1 + len, x0: l.at - half, x1: l.at + half };
    walk = { y0: R.y1 - into, y1: R.y1 + len, x0: l.at - walkHalf, x1: l.at + walkHalf };
    dir = [0, 1];
    tip = { x: l.at, y: R.y1 + len };
  } else {
    deck = { y0: R.y0 - len, y1: R.y0 + 12, x0: l.at - half, x1: l.at + half };
    walk = { y0: R.y0 - len, y1: R.y0 + into, x0: l.at - walkHalf, x1: l.at + walkHalf };
    dir = [0, -1];
    tip = { x: l.at, y: R.y0 - len };
  }
  return { deck, walk, gap: [l.at - LANDING.gap, l.at + LANDING.gap], dir, tip };
}

/** Причалы, доступные в главе: река разлилась и остров открыт. */
export function openLandings(chapter: number): Landing[] {
  if (!riverOpen(chapter)) return [];
  return LANDINGS.filter((l) => TERRITORIES[l.territory].chapter <= chapter);
}

const BRIDGE_DECKS: Rect[] = TERRITORIES.filter((t) => t.bridge).map((t) => {
  const r = t.bridge!.rect;
  const c = RIVER.bridgeClear;
  return t.bridge!.axis === 'x' ? { x0: r.x0, x1: r.x1, y0: r.y0 - c, y1: r.y1 + c } : { x0: r.x0 - c, x1: r.x1 + c, y0: r.y0, y1: r.y1 };
});
const landingObstacle = (l: Landing): Rect => inflate(landingGeom(l).deck, RIVER.landingClear);

const AIR_BOX: Rect = TERRITORIES.reduce(
  (b, t) => ({ x0: Math.min(b.x0, t.rect.x0), y0: Math.min(b.y0, t.rect.y0), x1: Math.max(b.x1, t.rect.x1), y1: Math.max(b.y1, t.rect.y1) }),
  { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity } as Rect,
);

/**
 * Куда можно лететь: суша открытых территорий (walk), берег открытых островов и вода между ними.
 * Закрытые территории (и их мосты), а также закрытый двор крепости недоступны; за пределы карты тоже нельзя. Клиент считает так же.
 */
export function airOk(chapter: number, walk: Rect[], x: number, y: number): boolean {
  if (insideRects(x, y, walk)) return true;
  for (const t of TERRITORIES) {
    const open = t.chapter <= chapter;
    const r = t.rect;
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return open && t.id !== FORT.territory;
    if (!open && t.bridge && insideRects(x, y, [t.bridge.rect])) return false;
  }
  const M = WINGS.margin;
  return x >= AIR_BOX.x0 - M && x <= AIR_BOX.x1 + M && y >= AIR_BOX.y0 - M && y <= AIR_BOX.y1 + M;
}

/** Движение в воздухе: как moveWithin, но по области полёта. */
export function moveFlying(chapter: number, walk: Rect[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (airOk(chapter, walk, nx, ny)) return [nx, ny];
  if (airOk(chapter, walk, nx, y)) return [nx, y];
  if (airOk(chapter, walk, x, ny)) return [x, ny];
  return [x, y];
}

function pierWalk(pier: { x: number; walkHalf: number; y0: number; y1: number }): Rect {
  return { x0: pier.x - pier.walkHalf, x1: pier.x + pier.walkHalf, y0: pier.y0, y1: pier.y1 };
}

function pierObstacle(pier: { x: number; half: number; y0: number; y1: number }): Rect {
  const half = pier.half + BOAT_CLEARANCE;
  return { x0: pier.x - half, x1: pier.x + half, y0: pier.y0 - BOAT_CLEARANCE, y1: pier.y1 + BOAT_CLEARANCE };
}

const HOME_PIER_OBSTACLE = pierObstacle(PIER);
const BAY_PIER_OBSTACLE = pierObstacle(BAY.pier);
const FOX_PIER_OBSTACLE = pierObstacle(FOX_PIER);

const obstacleCache = new Map<string, Rect[]>();

export function boatObstacles(chapter: number, homePier: boolean): Rect[] {
  const fox = chapter >= TERRITORIES[FOX_PIER.territory].chapter;
  const open = riverOpen(chapter);
  const key = `${fox ? 1 : 0}${homePier ? 1 : 0}${open ? chapter : 0}`;
  const cached = obstacleCache.get(key);
  if (cached) return cached;
  const out: Rect[] = [];
  if (homePier) out.push(HOME_PIER_OBSTACLE);
  if (fox) out.push(FOX_PIER_OBSTACLE);
  if (chapter >= BAY.chapter) out.push(BAY_PIER_OBSTACLE);
  if (open) {
    // под мостом проплыть нельзя, у мини-причалов лодка не проходит сквозь настил
    out.push(...BRIDGE_DECKS, ...openLandings(chapter).map(landingObstacle));
  }
  obstacleCache.set(key, out);
  return out;
}

export function boatPositionClear(x: number, y: number, obstacles: Rect[], chapter = 0): boolean {
  return inWater(chapter, x, y) && !insideRects(x, y, obstacles);
}

export function boatRouteClear(x: number, y: number, nx: number, ny: number, obstacles: Rect[]): boolean {
  const dx = nx - x;
  const dy = ny - y;
  return !obstacles.some((r) => {
    if (dx === 0) return x >= r.x0 && x <= r.x1 && Math.max(y, ny) >= r.y0 && Math.min(y, ny) <= r.y1;
    const a = (r.x0 - x) / dx;
    const b = (r.x1 - x) / dx;
    const enter = Math.max(0, Math.min(a, b));
    const exit = Math.min(1, Math.max(a, b));
    if (enter > exit) return false;
    const ey = y + enter * dy;
    const xy = y + exit * dy;
    return Math.max(ey, xy) >= r.y0 && Math.min(ey, xy) <= r.y1;
  });
}

export function moveBoat(obstacles: Rect[], x: number, y: number, nx: number, ny: number, chapter = 0): [number, number] {
  if (boatPositionClear(nx, ny, obstacles, chapter)) return [nx, ny];
  if (boatPositionClear(nx, y, obstacles, chapter)) return [nx, y];
  if (boatPositionClear(x, ny, obstacles, chapter)) return [x, ny];
  return [x, y];
}

/** Прямая между двумя точками целиком по воде и без препятствий (проверка шагом 20). */
export function boatLineClear(chapter: number, obstacles: Rect[], x: number, y: number, tx: number, ty: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / 20));
  for (let i = 0; i <= n; i++) {
    if (!boatPositionClear(x + ((tx - x) * i) / n, y + ((ty - y) * i) / n, obstacles, chapter)) return false;
  }
  return true;
}

const PATH_STEP = 40;

/**
 * Путь лодки по воде от точки к точке (поиск по сетке 40, затем спрямление). null, если маршрута нет.
 * Нужен для самовозврата: после разлива прямая от лодки к причалу может проходить по суше или под мостом.
 */
export function boatPath(chapter: number, obstacles: Rect[], x: number, y: number, tx: number, ty: number): { x: number; y: number }[] | null {
  if (boatLineClear(chapter, obstacles, x, y, tx, ty)) return [{ x: tx, y: ty }];
  const S = PATH_STEP;
  const X0 = -400;
  const Y0 = -400;
  const W = Math.ceil((AIR_BOX.x1 + 400 - X0) / S);
  const H = Math.ceil((AIR_BOX.y1 + 400 - Y0) / S);
  const cell = (cx: number, cy: number) => (cy * W + cx);
  const center = (c: number): [number, number] => [X0 + (c % W) * S + S / 2, Y0 + Math.floor(c / W) * S + S / 2];
  const clear = (c: number) => {
    const [px, py] = center(c);
    return boatPositionClear(px, py, obstacles, chapter);
  };
  const near = (px: number, py: number): number => {
    const cx = Math.floor((px - X0) / S);
    const cy = Math.floor((py - Y0) / S);
    let best = -1;
    let bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const c = cell(nx, ny);
        const [qx, qy] = center(c);
        const d = Math.hypot(qx - px, qy - py);
        if (d < bd && clear(c)) {
          bd = d;
          best = c;
        }
      }
    }
    return best;
  };
  const from = near(x, y);
  const to = near(tx, ty);
  if (from < 0 || to < 0) return null;
  const prev = new Int32Array(W * H).fill(-2);
  prev[from] = -1;
  const queue = [from];
  for (let head = 0; head < queue.length && prev[to] === -2; head++) {
    const c = queue[head];
    const cx = c % W;
    const cy = Math.floor(c / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = cell(nx, ny);
      if (prev[n] !== -2 || !clear(n)) continue;
      // по диагонали не режем углы суши
      if (dx && dy && (!clear(cell(cx + dx, cy)) || !clear(cell(cx, cy + dy)))) continue;
      prev[n] = c;
      queue.push(n);
    }
  }
  if (prev[to] === -2) return null;
  const raw: { x: number; y: number }[] = [];
  for (let c = to; c !== -1; c = prev[c]) {
    const [px, py] = center(c);
    raw.push({ x: px, y: py });
  }
  raw.reverse();
  raw.push({ x: tx, y: ty });
  // спрямление: от текущей точки к самой дальней видимой по воде
  const out: { x: number; y: number }[] = [];
  let cur = { x, y };
  let i = 0;
  while (i < raw.length) {
    let j = raw.length - 1;
    while (j > i && !boatLineClear(chapter, obstacles, cur.x, cur.y, raw[j].x, raw[j].y)) j--;
    out.push(raw[j]);
    cur = raw[j];
    i = j + 1;
  }
  return out;
}

export function nearestWalk(walk: Rect[], x: number, y: number): [number, number, number] {
  let bx = x;
  let by = y;
  let bd = Infinity;
  for (const r of walk) {
    const cx = Math.max(r.x0, Math.min(r.x1, x));
    const cy = Math.max(r.y0, Math.min(r.y1, y));
    const d = Math.hypot(cx - x, cy - y);
    if (d < bd) {
      bd = d;
      bx = cx;
      by = cy;
    }
  }
  return [bx, by, bd];
}

const FOX_PIER_WALK = pierWalk(FOX_PIER);

export function insideRects(x: number, y: number, rects: Rect[]): boolean {
  for (const r of rects) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  return false;
}

/**
 * Праздничная изгородь высокая: перед нижними и правыми краями острова (там она стоит перед овечкой) ходить можно
 * не ближе HEDGE_IN к краю. Проёмы под мосты, причалы и врата остаются.
 */
export const HEDGE_IN = 76;

export function hedgeWalk(walk: Rect[], chapter: number, homePier: boolean): Rect[] {
  let out = walk;
  for (const t of TERRITORIES) {
    if (t.chapter > chapter || t.id === FORT.territory) continue;
    const r = t.rect;
    for (const edge of ['s', 'e'] as const) {
      const gaps: [number, number][] = [];
      for (const other of TERRITORIES) {
        const b = other.bridge;
        if (b && b.from === t.id && b.axis === (edge === 's' ? 'y' : 'x')) gaps.push(edge === 's' ? [b.rect.x0 - 12, b.rect.x1 + 12] : [b.rect.y0 - 12, b.rect.y1 + 12]);
      }
      if (edge === 'e' && t.id === SECRET.gate.territory) gaps.push([SECRET.gate.y - SECRET.fenceGap, SECRET.gate.y + SECRET.fenceGap]);
      if (edge === 's' && homePier && t.id === PIER.territory) gaps.push([PIER.x - PIER.half - 10, PIER.x + PIER.half + 10]);
      if (riverOpen(chapter)) for (const l of openLandings(chapter)) if (l.territory === t.id && l.edge === edge) gaps.push(landingGeom(l).gap);
      let from: number = edge === 's' ? r.x0 : r.y0;
      const end: number = edge === 's' ? r.x1 : r.y1;
      for (const [a, b] of [...gaps.sort((p, q) => p[0] - q[0]), [end, end]]) {
        if (a > from) {
          const strip = edge === 's' ? { x0: from, x1: a, y0: r.y1 - HEDGE_IN, y1: r.y1 } : { x0: r.x1 - HEDGE_IN, x1: r.x1, y0: from, y1: a };
          out = out.flatMap((w) => subtractRect(w, strip));
        }
        from = Math.max(from, b);
      }
    }
  }
  return out;
}

/** Рух у межах відкритої території: спершу повністю, потім ковзання вздовж осі, інакше стоїмо. Те саме рахує клієнт. */
export function moveWithin(rects: Rect[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (insideRects(nx, ny, rects)) return [nx, ny];
  if (insideRects(nx, y, rects)) return [nx, y];
  if (insideRects(x, ny, rects)) return [x, ny];
  return [x, y];
}

export function cartPositionClear(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, radius: number = CART.radius): boolean {
  return insideRects(x, y, walk) && SITES.every((site, i) =>
    !sites[i]?.built || Math.hypot(x - site.x, y - site.y) >= SOLID_RADIUS[site.type] + radius,
  );
}

export function moveCart(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, nx: number, ny: number): [number, number] {
  if (cartPositionClear(walk, sites, nx, ny)) return [nx, ny];
  if (cartPositionClear(walk, sites, nx, y)) return [nx, y];
  if (cartPositionClear(walk, sites, x, ny)) return [x, ny];
  return [x, y];
}

/**
 * Разгон и торможение тележки: из скорости `v` к `target` (пикс/с) за dt секунд. Возвращает [путь, новая скорость].
 * Считается точно, поэтому тик сервера и кадры клиента дают один и тот же путь. Зеркало: cartPace в kingdomMap.ts на клиенте.
 */
export function cartPace(v: number, target: number, dt: number): [number, number] {
  const rate = target > v ? CART.accel : CART.brake;
  const t = Math.min(dt, Math.abs(target - v) / rate);
  const next = t < dt ? target : v + Math.sign(target - v) * rate * dt;
  return [((v + next) / 2) * t + next * (dt - t), next];
}

export function cartPusherPoint(walk: Rect[], sites: readonly { built: boolean }[], x: number, y: number, ang: number): [number, number] {
  for (const offset of [CART.pushOffset, CART.pushOffset / 2]) {
    const px = x - Math.cos(ang) * offset;
    const py = y - Math.sin(ang) * offset;
    if (cartPositionClear(walk, sites, px, py, 0)) return [px, py];
  }
  return [x, y];
}

/** Територія за точкою (острів або міст, що веде до острова); 0, якщо поза всім. */
export function territoryAt(x: number, y: number): number {
  for (const t of TERRITORIES) {
    const r = t.rect;
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return t.id;
  }
  if (x >= FOX_PIER_WALK.x0 && x <= FOX_PIER_WALK.x1 && y >= FOX_PIER_WALK.y0 && y <= FOX_PIER_WALK.y1) return FOX_PIER.territory;
  for (const l of LANDINGS) if (insideRects(x, y, [landingGeom(l).walk])) return l.territory;
  return 0;
}

/** Вузол доступний у цій главі: його територія відкрита, вузол не прибраний. */
export function nodeActive(n: MapNode, chapter: number): boolean {
  return !n.cleared && TERRITORIES[n.t].chapter <= chapter;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Доля «на улице» у жителя `id` в час `h` (0..24): 0 - спит в доме, 1 - гуляет/работает; к ночи все возвращаются домой к ~21:30, утром выходят около 06:00. */
export function outdoorK(h: number, id: number): number {
  const j = ((id * 37) % 10) / 20; // 0..0.45 ч: чтобы жители не выходили синхронно
  return smooth(5.6 + j, 6.2 + j, h) * (1 - smooth(20.4 + j * 0.6, 21.2 + j * 0.6, h));
}

/** Выходная точка residentPos (без аллокаций): x, y, угол взгляда. */
/** `o` - доля «на улице» (0 - внутри дома, не рисуется). */
export const RESIDENT_POS = { x: 0, y: 0, a: 0, o: 1 };

/**
 * Позиция жителя - чистая функция id и времени комнаты `T` (мс): сервер и клиент считают одинаково, по сети позиции не идут.
 * Взрослый ходит между домом и рабочим местом (на том же острове), малыш бродит вокруг дома.
 */
export function residentPos(id: number, kid: boolean, hx: number, hy: number, htr: number, wx: number, wy: number, wtr: number, T: number, hour = 12) {
  const v = id;
  const sameIsle = wtr === htr;
  const tx = kid || !sameIsle ? hx : wx;
  const ty = kid || !sameIsle ? hy : wy;
  const toHome = tx === hx && ty === hy;
  const per = 14000 + (v % 9) * 1700;
  const ph = ((T + v * 4100) % per) / per;
  const k = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
  const e = k * k * (3 - 2 * k);
  const ox = ((v * 37) % 50) - 25;
  const oy = ((v * 53) % 50) - 25;
  const dir = ph < 0.5 ? 1 : -1;
  const wob = kid ? 0.7 : 1;
  RESIDENT_POS.x = hx + 70 + ox + (tx - hx - 70 - ox) * e + (toHome ? Math.cos(T / 1900 + v) * 50 * wob : 0);
  RESIDENT_POS.y = hy + 60 + oy + (ty - hy - 60 - oy) * e + (toHome ? Math.sin(T / 1300 + v) * 36 * wob : 0);
  RESIDENT_POS.a = Math.atan2((ty - hy) * dir, (tx - hx) * dir);
  const o = outdoorK(hour, id);
  RESIDENT_POS.o = o;
  if (o < 1) {
    // вечером идут к двери дома, утром выходят от неё
    const dx = hx + 40;
    const dy = hy + 56;
    RESIDENT_POS.x = dx + (RESIDENT_POS.x - dx) * o;
    RESIDENT_POS.y = dy + (RESIDENT_POS.y - dy) * o;
  }
  return RESIDENT_POS;
}

/** Выходная точка shipwrightPos (без аллокаций): x, y, угол взгляда, `o` - доля «на улице», `act`: 0 идёт, 1 работает у станка, 2 несёт груз, 3 кладёт груз. */
export const SHIPWRIGHT_POS = { x: 0, y: 0, a: 0, o: 1, act: 0 };

/** Маршрут бригады корабелов: станки (BAY.stations) и склад (индекс 4) по кругу. Время работы на месте и скорость шага, мс и ед/с. */
const SW_ROUTE = [0, 1, 4, 2, 3] as const;
const SW_WORK = [9000, 9000, 4000, 9000, 9000] as const;
const SW_SPEED = 70;
interface SwLeg { fx: number; fy: number; tx: number; ty: number; walk: number; work: number; carry: boolean }
interface SwNode { x: number; y: number; work: number; carry?: boolean }
function legsOf(nodes: readonly SwNode[]): { legs: SwLeg[]; cycle: number } {
  const legs: SwLeg[] = [];
  let cycle = 0;
  for (let i = 0; i < nodes.length; i++) {
    const f = nodes[i];
    const t = nodes[(i + 1) % nodes.length];
    const walk = (Math.hypot(t.x - f.x, t.y - f.y) / SW_SPEED) * 1000;
    legs.push({ fx: f.x, fy: f.y, tx: t.x, ty: t.y, walk, work: f.work, carry: !!f.carry });
    cycle += f.work + walk;
  }
  return { legs, cycle };
}
const YARD_PLAN = legsOf(SW_ROUTE.map((k, i) => ({ x: BAY.stations[k].x, y: BAY.stations[k].y, work: SW_WORK[i], carry: SW_ROUTE[(i + 1) % SW_ROUTE.length] === 4 })));
/**
 * Маршрут при стройке корабля: берут материал у склада верфи (станция 4), несут к борту и работают у корпуса на стапеле; к западному борту ходят
 * в обход кормы (через корпус не идут). `carry` - идут с грузом до первого места работы.
 */
const HULL_E = SHIP.slip.cx + SHIP.beam / 2 + 28;
const HULL_N = SHIP.slip.y0 - 34;
const STORE_POINT = BAY.stations[4];
const SHIP_PLAN = legsOf([
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: SHIP.slip.y0 + 70, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 150, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 230, work: 8000 },
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: SHIP.slip.y0 + 310, work: 8000 },
  { x: HULL_E, y: SHIP.slip.y0 + 390, work: 8000 },
  { x: STORE_POINT.x, y: STORE_POINT.y, work: 4000, carry: true },
  { x: HULL_E, y: HULL_N, work: 0, carry: true },
  { x: SHIP.slip.cx + 30, y: HULL_N, work: 8000 },
  { x: SHIP.slip.cx - 40, y: HULL_N, work: 8000 },
  { x: HULL_E, y: HULL_N, work: 0 },
]);

/**
 * Позиция корабела (чистая функция id, номера в бригаде `slot`, времени комнаты `T` и часа): работает у станков верфи, носит груз на склад верфи,
 * вечером уходит к домику корабелов, ночью внутри. Сервер и клиент считают одинаково, по сети позиции не идут.
 */
export function shipwrightPos(id: number, slot: number, T: number, hour = 12, ship = false) {
  const plan = ship ? SHIP_PLAN : YARD_PLAN;
  let t = (T + slot * 11_300 + id * 1700) % plan.cycle;
  let leg = plan.legs[0];
  let phase = 0;
  for (const l of plan.legs) {
    leg = l;
    if (t < l.work) {
      phase = 0;
      break;
    }
    t -= l.work;
    if (t < l.walk) {
      phase = 1;
      break;
    }
    t -= l.walk;
    phase = 2;
  }
  const P = SHIPWRIGHT_POS;
  if (phase === 0) {
    P.x = leg.fx + Math.sin(T / 420 + id) * 3;
    P.y = leg.fy + Math.cos(T / 520 + id) * 2;
    P.a = Math.atan2(leg.ty - leg.fy, leg.tx - leg.fx);
    P.act = leg.carry ? 3 : 1;
  } else if (phase === 1) {
    const k = leg.walk > 0 ? t / leg.walk : 1;
    P.x = leg.fx + (leg.tx - leg.fx) * k;
    P.y = leg.fy + (leg.ty - leg.fy) * k;
    P.a = Math.atan2(leg.ty - leg.fy, leg.tx - leg.fx);
    P.act = leg.carry ? 2 : 0;
  } else {
    P.x = leg.tx;
    P.y = leg.ty;
    P.a = 0;
    P.act = 0;
  }
  const o = outdoorK(hour, id);
  P.o = o;
  if (o < 1) {
    P.x = BAY.bunk.x + (P.x - BAY.bunk.x) * o;
    P.y = BAY.bunk.y + (P.y - BAY.bunk.y) * o;
    P.act = 0;
  }
  return P;
}

/** Путь через мосты от территории `from` к логову: точки на осевой линии моста (вход и выход) и сама точка логова. */
export function lairRoute(from: number, lair: number): { x: number; y: number }[] {
  const L = LAIRS[lair];
  const chain: number[] = [];
  for (let t = L.territory; ; t = TERRITORIES[t].bridge!.from) {
    chain.unshift(t);
    if (t === 0 || !TERRITORIES[t].bridge) break;
  }
  const start = Math.max(0, chain.indexOf(from));
  const out: { x: number; y: number }[] = [];
  for (let i = Math.max(1, start + 1); i < chain.length; i++) {
    const b = TERRITORIES[chain[i]].bridge!;
    const r = b.rect;
    if (b.axis === 'x') {
      const cy = (r.y0 + r.y1) / 2;
      out.push({ x: r.x0 - 30, y: cy }, { x: r.x1 + 30, y: cy });
    } else {
      const cx = (r.x0 + r.x1) / 2;
      out.push({ x: cx, y: r.y0 - 30 }, { x: cx, y: r.y1 + 30 });
    }
  }
  out.push({ x: L.x, y: L.y });
  return out;
}

/** Патруль стражника: точка вокруг казармы - чистая функция id и времени (клиент считает так же, по сети идёт только бой). */
export const GUARD_POS = { x: 0, y: 0 };
export function guardPatrol(id: number, T: number, bx: number, by: number) {
  const a = T / 5200 + id * 2.1;
  GUARD_POS.x = bx + Math.cos(a) * 130;
  GUARD_POS.y = by + 90 + Math.sin(a) * 70;
  return GUARD_POS;
}
