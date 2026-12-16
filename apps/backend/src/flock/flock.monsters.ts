import { FLOCK_CONFIG } from './flock.config';
import { radiusOf, type FlockWorld, type Player, type Rng } from './flock.engine';

const C = FLOCK_CONFIG;
const M = C.monsters;

interface MonsterBrain {
  /** Зсув, щоб думки чудовиськ не збігалися в одному тіку. */
  offset: number;
}

export function initMonster(p: Player, rng: Rng) {
  const brain: MonsterBrain = { offset: Math.floor(rng() * M.thinkEvery) };
  p.brain = brain;
}

/** Чи можна напасти на гравця: людина чи звичайний бот (не чудовисько, вовк, тигр і вожак), жива, не на паузі, без щита й привида, не новачок (перші botGraceMs). */
function attackable(world: FlockWorld, o: Player | undefined): o is Player {
  return (
    !!o &&
    o.alive &&
    !o.monster &&
    !o.wolf &&
    !o.tiger &&
    !o.boss &&
    !o.paused &&
    !world.isShielded(o) &&
    !world.isGhost(o) &&
    world.now - o.spawnedAt >= C.botGraceMs
  );
}

/**
 * Дешевий ШІ: рідше за звичайних ботів (раз на monsters.thinkEvery тіків) шукає найближчу клітину гравця (людини чи бота), на яку можна
 * напасти, - спершу в пространственій сітці навколо (aggroRadius), інакше біжить до найближчого такого гравця на карті.
 * Лави не боїться (стежить лише за ціллю), ділитися й кидати не вміє. Між думками їде за попереднім напрямком.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function thinkMonster(world: FlockWorld, p: Player, _rng: Rng) {
  const brain = p.brain as MonsterBrain | undefined;
  if (!brain) return;
  if ((world.tickNo + brain.offset) % M.thinkEvery !== 0) return;
  const me = world.centroid(p);
  let tx = 0;
  let ty = 0;
  let best = Infinity;
  world.queryCells(me.x, me.y, M.aggroRadius, (c) => {
    const owner = world.players.get(c.pid);
    if (!attackable(world, owner)) return;
    const d = Math.hypot(c.x - me.x, c.y - me.y) - radiusOf(c.mass);
    if (d < best) {
      best = d;
      tx = c.x;
      ty = c.y;
    }
  });
  if (best === Infinity) {
    for (const o of world.players.values()) {
      if (!attackable(world, o)) continue;
      const c = world.centroid(o);
      const d = Math.hypot(c.x - me.x, c.y - me.y);
      if (d < best) {
        best = d;
        tx = c.x;
        ty = c.y;
      }
    }
  }
  if (best === Infinity) {
    p.power = 0;
    return;
  }
  p.angle = Math.atan2(ty - me.y, tx - me.x);
  p.power = 1;
}

// ---------- «Снежный Вифлеем»: пастухи-охоронці ----------
interface ShepherdBrain {
  offset: number;
  /** Пост, до якого пастух повертається, і його «повідець». */
  post: { x: number; y: number };
}

export function initShepherd(p: Player, rng: Rng, post: { x: number; y: number }) {
  const brain: ShepherdBrain = { offset: Math.floor(rng() * C.bethlehem.shepherds.thinkEvery), post };
  p.brain = brain;
}

/**
 * Охоронець: найближчий гравець, на якого можна напасти, у радіусі aggroRadius ВІД ПОСТА (не від себе: інакше погоня стягує пастуха
 * з посту), і сам пастух не далі leash від поста - женеться за ним; інакше повертається на пост і стоїть. Дешевий: раз на thinkEvery тіків,
 * одне сканування просторової сітки навколо поста.
 */
export function thinkShepherd(world: FlockWorld, p: Player) {
  const brain = p.brain as ShepherdBrain | undefined;
  const S = C.bethlehem.shepherds;
  if (!brain || (world.tickNo + brain.offset) % S.thinkEvery !== 0) return;
  const me = world.centroid(p);
  const homeD = Math.hypot(me.x - brain.post.x, me.y - brain.post.y);
  let tx = 0;
  let ty = 0;
  let best = Infinity;
  if (homeD <= S.leash) {
    world.queryCells(brain.post.x, brain.post.y, S.aggroRadius, (c) => {
      const owner = world.players.get(c.pid);
      if (!attackable(world, owner)) return;
      const d = Math.hypot(c.x - me.x, c.y - me.y) - radiusOf(c.mass);
      if (d < best) {
        best = d;
        tx = c.x;
        ty = c.y;
      }
    });
  }
  if (best === Infinity) {
    // нікого поруч (або занадто далеко від поста): назад на пост і стоїмо
    if (homeD < 40) {
      p.power = 0;
      return;
    }
    p.angle = Math.atan2(brain.post.y - me.y, brain.post.x - me.x);
    p.power = 1;
    return;
  }
  p.angle = Math.atan2(ty - me.y, tx - me.x);
  p.power = 1;
}
