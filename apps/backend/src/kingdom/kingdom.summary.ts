import { HEN } from './kingdom.config';
import { PIRATES } from './kingdom.pirates';
import type { PersistedRoom } from './kingdom.room';

/**
 * Компактная сводка сохранения для карты глав в лобби (без загрузки комнаты в память). Только то, что уже лежит в сохранении:
 * сид карты, построенные здания и уровни, жители, побеждённые звери, этапы крепости, состояние курочек и древнего острова, зоны,
 * главы с выданной наградой. Поля необязательные: у старых сохранений часть из них пустая, клиент это учитывает.
 */
export interface MapSummary {
  seed: number;
  /** Построенные здания: [id площадки, уровень]. */
  sites: [number, number][];
  /** Жители: [id, ребёнок 0|1, дом, состояние]. */
  res: [number, number, number, number][];
  beasts: number;
  fort: number;
  fox: number;
  /** Строка `hn` как в welcome: доставлено [4], починено, отбито волн, состояние, договор, волки, число волн. */
  hn?: number[];
  /** Строка `an` как в welcome: таблички, валуны, шестерни, ... */
  an?: number[];
  zn?: number[][];
  /** Секретная ветка: [ключи, вставлено, флаги]. Только если врата уже осмотрены (иначе ветка скрыта). */
  sx?: number[];
  /** Главы, награду за которые этот игрок получил в этом королевстве. */
  rewarded: number[];
  /** Корабли на карте: [наш (0 нет, 1 в родных водах, 2 у Королевства кроликов), трофейный 0|1]. */
  ships?: [number, number];
  /** Где сейчас стоят овечки королевства: [x, y, скин, это я 0|1]. */
  people?: [number, number, number, number][];
}

const MAX_RES = 64;
const PARKED = 400;

export function mapSummary(state: PersistedRoom | undefined | null, userId: string): MapSummary | undefined {
  if (!state || typeof state.seed !== 'number') return undefined;
  const sites: [number, number][] = [];
  for (const s of state.sites ?? []) if (s && s.built) sites.push([s.id, Math.max(1, s.level ?? 1)]);
  const res: [number, number, number, number][] = [];
  for (const r of (state.residents ?? []).slice(0, MAX_RES)) res.push([r[0], r[1] ? 1 : 0, r[2] ?? 0, r[5] ?? 0]);
  const rewarded = (state.done ?? []).filter((ch) => {
    const who = state.rewardees?.[ch];
    return !who || who.includes(userId);
  });
  const out: MapSummary = { seed: state.seed, sites, res, beasts: state.beasts ?? 0, fort: state.fort ?? 0, fox: state.foxCleared ?? 0, rewarded };
  if (state.hen) out.hn = [...state.hen.d, state.hen.f, state.hen.w, state.hen.k ? 3 : 0, state.hen.p, 0, HEN.defense.waves.length];
  if (state.anc) out.an = [state.anc.t, state.anc.r, state.anc.g, state.anc.gp, ...state.anc.d, state.anc.p, state.anc.x, state.anc.f, 0, 0];
  if (state.secret && (state.secret.k > 0 || state.secret.m || state.secret.o)) out.sx = [state.secret.k | 0, state.secret.i | 0, (state.secret.o ? 1 : 0) | 2 | (state.secret.w ? 4 : 0) | (state.secret.c ? 8 : 0)];
  const people: [number, number, number, number][] = [];
  for (const p of state.players ?? []) if (Number.isFinite(p.x) && Number.isFinite(p.y)) people.push([p.x, p.y, p.skin | 0, p.uid === userId ? 1 : 0]);
  if (people.length) out.people = people;
  const ship = state.ship;
  if (ship?.l === 2) {
    const n = ship.n;
    // купленный в кафе стоит на якоре у норы, пока его не повели домой
    const far = !!state.cafe?.bought && !!n && Math.hypot((n.x ?? 0) - PIRATES.escape.x, (n.y ?? 0) - PIRATES.escape.y) <= PARKED;
    out.ships = [ship.w ? 0 : far ? 2 : 1, ship.r ? 1 : 0];
  }
  if (state.zn) out.zn = state.zn.map((z) => [z[0], z[1]]);
  return out;
}
