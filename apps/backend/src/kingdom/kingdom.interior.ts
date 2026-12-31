import { INTERIORS, type InteriorDef, type Rect } from './kingdom.config';

/**
 * Интерьерные зоны (шахта, позже храм): чистые функции. Состояние зоны - две маски: открытые участки и осмотренные точки.
 * Клиент считает так же (зеркало в kingdomMap.ts).
 */
export type ZoneState = [open: number, seen: number];

const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/** Запас вокруг областей ходьбы, в пределах которого точка ещё считается «внутри» (чтобы отбрасывание у стены не выбрасывало наружу). */
const MARGIN = 4;

export function freshZones(): ZoneState[] {
  return INTERIORS.map(() => [1, 0] as ZoneState);
}

/** Маска всех участков и всех точек зоны. */
export function fullMasks(def: InteriorDef): ZoneState {
  return [(1 << def.sections.length) - 1, (1 << def.points.length) - 1];
}

/** Всё, по чему ходят в участке: залы и проходы за потайными плитами (`gates`). */
const floorOf = (s: InteriorDef['sections'][number]): readonly Rect[] => (s.gates ? [...s.walk, ...s.gates.map((g) => g.rect)] : s.walk);

/** Область зоны, в которой лежит точка (по всем участкам, открытым и закрытым); -1 - точка не в интерьере. */
export function interiorAt(x: number, y: number): number {
  for (const d of INTERIORS) {
    for (const s of d.sections) for (const r of floorOf(s)) if (x >= r.x0 - MARGIN && x <= r.x1 + MARGIN && y >= r.y0 - MARGIN && y <= r.y1 + MARGIN) return d.id;
  }
  return -1;
}

/** Области ходьбы открытых участков зон (для `walkRects`). Зона видна только с главы `chapter`. */
export function interiorWalk(chapter: number, zones: readonly (readonly number[])[]): Rect[] {
  const out: Rect[] = [];
  for (const d of INTERIORS) {
    if (d.chapter > chapter) continue;
    const open = zones[d.id]?.[0] ?? 1;
    const seen = zones[d.id]?.[1] ?? 0;
    // зона за секретными вратами: проходима только когда врата открыты (бит 2 маски участков - «врата открыты»)
    if (d.needs === 'gateOpen' && !(open & 2)) continue;
    for (const s of d.sections) {
      if (s.id !== 0 && !(open & (1 << s.id))) continue;
      for (const r of s.walk) out.push({ ...r });
      for (const gate of s.gates ?? []) if (seen & (1 << gate.point)) out.push({ ...gate.rect });
    }
  }
  return out;
}

/** Контрольная точка зоны: последнего открытого участка. */
export function checkpointOf(def: InteriorDef, open: number): { x: number; y: number } {
  let cp = def.sections[0].checkpoint;
  for (const s of def.sections) if (s.id === 0 || (open >> s.id) & 1) cp = s.checkpoint;
  return cp;
}

/** Номер участка по точке (первый участок, чья область содержит её); -1 - нигде. */
export function sectionAt(def: InteriorDef, x: number, y: number): number {
  for (const s of def.sections) for (const r of floorOf(s)) if (inRect(x, y, r)) return s.id;
  return -1;
}

/** Зона исследована: открыты все участки и осмотрены все точки. */
export function explored(def: InteriorDef, st: readonly number[]): boolean {
  const f = fullMasks(def);
  return ((st[0] ?? 0) & f[0]) === f[0] && ((st[1] ?? 0) & f[1]) === f[1];
}

/** Приводит маски из сохранения к допустимым: только существующие участки/точки, участок 0 всегда открыт, а участок открыт лишь вместе с предыдущими. */
export function cleanZone(def: InteriorDef, raw: unknown): ZoneState {
  const a = Array.isArray(raw) ? raw : [];
  const f = fullMasks(def);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0);
  let open = (num(a[0]) & f[0]) | 1;
  for (let i = 1; i < def.sections.length; i++) if (((open >> i) & 1) && !((open >> (i - 1)) & 1)) open &= ~(1 << i);
  return [open, num(a[1]) & f[1]];
}
