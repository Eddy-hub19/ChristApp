/**
 * Глава 13, подглавы 54-58: головоломки, каждая проходится одним игроком по очереди действий.
 * 54 кладовые: вынести гниль в компост, повернуть четыре колена труб по схеме, запустить вентилятор.
 * 55 гонки: своя трасса в `RACE.origin` - мостик на рычаге (держать напарнику или рвануть, пока опускается), качающиеся плоты,
 *    длинный обход без них; упал в воду - назад к последнему флагу. Время не требуется.
 * 56 лунные грядки: фаза луны (где входит луч) и три зеркала; луч должен выйти на очередную грядку (16, 15, 17).
 * 57 тёмные ходы: три факела в держатели. 58 саботаж: обвинить по улике.
 */
export const VENT = {
  rot: [[16060, 800], [16150, 1000], [16300, 800], [16390, 995]] as const,
  compost: [16040, 1000] as const,
  valves: [[16170, 900], [16240, 900], [16310, 900], [16380, 900]] as const,
  /** Положения колен по схеме на стене. */
  answer: [1, 3, 2, 1] as const,
  fan: [16390, 800] as const,
  reach: 30,
} as const;

export const MIRRORS = {
  /** Поле 5x5, луч входит слева в строку по фазе луны. */
  size: 5,
  rows: [0, 2, 4] as const,
  mirrors: [[1, 0], [1, 2], [3, 2]] as const,
  /** Грядки: куда выходит луч с поля. */
  beds: [
    { point: 16, out: 'bottom', at: 3 },
    { point: 15, out: 'top', at: 1 },
    { point: 17, out: 'top', at: 3 },
  ] as const,
  /** Мировые координаты диска луны и зеркал. */
  dial: [16750, 690] as const,
  spots: [[16820, 870], [16920, 690], [17050, 870]] as const,
  reach: 40,
} as const;

export const TORCHES = {
  stand: [17130, 680] as const,
  holders: [[17070, 830], [17260, 625], [17410, 830]] as const,
  reach: 45,
} as const;

export const ACCUSE = {
  suspects: ['lopukh', 'baker', 'guard'] as const,
  evidence: ['document', 'footprint', 'seeds'] as const,
  answer: 'lopukh:document',
  cooldownMs: 4000,
} as const;

export const RACE = {
  origin: { x: 24000, y: 0 },
  cell: 70,
  radius: 12,
  /** `#` стена, `~` вода, `p` плот (то есть, то нет), `b` мостик, `L` рычаг мостика, `S` старт, `1 2 3` флаги. */
  map: [
    '####################',
    '#S....~~...1..~~...#',
    '#.....pp......pp..3#',
    '#.....~~......~~...#',
    '#..L..bb...#..~~...#',
    '#.....~~...#..~~...#',
    '#.....~~...#..bb.2.#',
    '#.....~~......~~.L.#',
    '####################',
  ] as readonly string[],
  /** Кролик-соперник проходит трассу за это время: финиш раньше него - первое место. */
  rabbitMs: 26_000,
  platformMs: 1800,
  bridgeMs: 6000,
  /** Где начинают и куда выходят (нора, участок гонок). */
  enter: [16450, 790] as const,
  out: [16670, 830] as const,
} as const;

export interface PersistedTrials {
  r?: number;
  v?: number[];
  f?: number;
  m?: number[];
  b?: number;
  t?: number;
}

export const raceTile = (x: number, y: number) => RACE.map[Math.floor(y / RACE.cell)]?.[Math.floor(x / RACE.cell)] ?? '#';

export function raceCell(tile: string): [number, number] {
  const row = RACE.map.findIndex((r) => r.includes(tile));
  return [(RACE.map[row].indexOf(tile) + 0.5) * RACE.cell, (row + 0.5) * RACE.cell];
}

/** Куда выходит луч: сторона поля и номер клетки; `mirrors` - маска, бит 1 - зеркало «\», 0 - «/». */
export function traceBeam(moon: number, mirrors: number): { out: 'top' | 'bottom' | 'left' | 'right'; at: number; path: [number, number][] } {
  let x = 0;
  let y: number = MIRRORS.rows[moon];
  let dx = 1;
  let dy = 0;
  const path: [number, number][] = [];
  for (let i = 0; i < 40 && x >= 0 && y >= 0 && x < MIRRORS.size && y < MIRRORS.size; i++) {
    path.push([x, y]);
    const m = MIRRORS.mirrors.findIndex(([mx, my]) => mx === x && my === y);
    if (m >= 0) [dx, dy] = mirrors & (1 << m) ? [dy, dx] : [-dy, -dx];
    x += dx;
    y += dy;
  }
  const out = y < 0 ? 'top' : y >= MIRRORS.size ? 'bottom' : x < 0 ? 'left' : 'right';
  return { out, at: out === 'top' || out === 'bottom' ? x : y, path };
}

export type TrialEvent = { k: 'point'; id: number } | { k: 'move'; slot: number; x: number; y: number; inside: boolean } | { k: 'fall'; slot: number } | { k: 'rabbit'; ms: number } | { k: 'finish'; first: boolean } | { k: 'ach'; id: 'hareRacer' };
export type TrialResult = 'ok' | 'bad' | 'far' | 'busy' | 'locked' | 'cooldown';

const near = (x: number, y: number, p: readonly [number, number], r: number) => Math.hypot(x - p[0], y - p[1]) <= r;

/** Что в лапах: 1 ящик гнили, 2 факел. */
export class Trials {
  /** Вынесенные ящики (маска), колена труб, фаза луны, зеркала (маска), факелы в держателях (маска). */
  rot = 0;
  valves = [0, 0, 0, 0];
  moon = 1;
  mirrors = 0;
  torches = 0;
  readonly hands = new Map<number, { what: 1 | 2; rot: number }>();
  /** Кто на трассе: локальные координаты и последний флаг. Не сохраняется. */
  readonly race = new Map<number, { x: number; y: number; flag: number }>();
  /** Когда финиширует кролик в идущем забеге. */
  private rabbitAt = 0;
  bridgeUntil = 0;
  private accuseAt = 0;

  static restore(s?: PersistedTrials): Trials {
    const t = new Trials();
    const int = (v: unknown, max: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : d);
    t.rot = int(s?.r, 15);
    t.valves = t.valves.map((_, i) => int(s?.v?.[i], 3));
    t.moon = int(s?.f, 2, 1);
    t.mirrors = int(s?.m?.[0], 7);
    t.torches = int(s?.t, 7);
    return t;
  }

  serialize(): PersistedTrials | undefined {
    if (!this.rot && !this.torches && !this.mirrors && this.moon === 1 && this.valves.every((v) => !v)) return undefined;
    return { r: this.rot || undefined, v: this.valves.some((v) => v) ? [...this.valves] : undefined, f: this.moon, m: this.mirrors ? [this.mirrors] : undefined, t: this.torches || undefined };
  }

  drop(slot: number) {
    this.hands.delete(slot);
    this.race.delete(slot);
  }

  /** `seen` - отмеченные точки зоны. `T` - время комнаты. */
  command(slot: number, op: string, x: number, y: number, seen: (id: number) => boolean, T: number): { r: TrialResult; events: TrialEvent[] } {
    const done = (r: TrialResult, events: TrialEvent[] = []) => ({ r, events });
    const [name, a, b] = op.split(':');
    if (name === 'leave') {
      if (!this.race.delete(slot)) return done('bad');
      return done('ok', [{ k: 'move', slot, x: RACE.enter[0], y: RACE.enter[1], inside: false }]);
    }
    if (this.race.has(slot)) return done('busy');
    const h = this.hands.get(slot);
    if (name === 'race') {
      // пройденную гонку можно бежать снова: кролика ещё можно обогнать
      if (!near(x, y, RACE.enter, 100)) return done('far');
      const [sx, sy] = raceCell('S');
      this.hands.delete(slot);
      // кролик стартует с первой овечкой; присоединившаяся бежит против того же времени
      if (!this.race.size) this.rabbitAt = T + RACE.rabbitMs;
      this.race.set(slot, { x: sx, y: sy, flag: 0 });
      return done('ok', [{ k: 'move', slot, x: RACE.origin.x + sx, y: RACE.origin.y + sy, inside: true }, { k: 'rabbit', ms: Math.max(0, this.rabbitAt - T) }]);
    }
    if (name === 'rot') {
      if (h) return done('busy');
      const taken = [...this.hands.values()].filter((o) => o.what === 1).map((o) => o.rot);
      const i = VENT.rot.findIndex((p, n) => near(x, y, p, VENT.reach) && !(this.rot & (1 << n)) && !taken.includes(n));
      if (i < 0) return done('far');
      this.hands.set(slot, { what: 1, rot: i });
      return done('ok');
    }
    if (name === 'compost') {
      if (h?.what !== 1) return done('bad');
      if (!near(x, y, VENT.compost, VENT.reach + 10)) return done('far');
      this.rot |= 1 << h.rot;
      this.hands.delete(slot);
      const n = VENT.rot.filter((_, i) => this.rot & (1 << i)).length;
      return done('ok', n === 2 ? [{ k: 'point', id: 9 }] : n === 4 ? [{ k: 'point', id: 9 }, { k: 'point', id: 10 }] : []);
    }
    if (name === 'valve') {
      const i = Number(a);
      if (!VENT.valves[i] || seen(11)) return done('bad');
      if (!near(x, y, VENT.valves[i], VENT.reach)) return done('far');
      this.valves[i] = (this.valves[i] + 1) % 4;
      return done('ok');
    }
    if (name === 'fan') {
      if (seen(11)) return done('bad');
      if (!near(x, y, VENT.fan, VENT.reach + 10)) return done('far');
      // гниль не вынесена или трубы не по схеме - воздух не идёт
      if (this.rot !== 15 || this.valves.some((v, i) => v !== VENT.answer[i])) return done('locked');
      return done('ok', [{ k: 'point', id: 11 }]);
    }
    if (name === 'moon' || name === 'mirror') {
      const i = Number(a);
      const spot = name === 'moon' ? MIRRORS.dial : MIRRORS.spots[i];
      if (!spot || seen(17)) return done('bad');
      if (!near(x, y, spot, MIRRORS.reach)) return done('far');
      if (name === 'moon') this.moon = (this.moon + 1) % 3;
      else this.mirrors ^= 1 << i;
      const beam = traceBeam(this.moon, this.mirrors);
      const bed = MIRRORS.beds.find((d) => !seen(d.point));
      return done('ok', bed && bed.out === beam.out && bed.at === beam.at ? [{ k: 'point', id: bed.point }] : []);
    }
    if (name === 'torch') {
      if (h) return done('busy');
      if (seen(18)) return done('bad');
      if (!near(x, y, TORCHES.stand, TORCHES.reach)) return done('far');
      this.hands.set(slot, { what: 2, rot: -1 });
      return done('ok');
    }
    if (name === 'mount') {
      if (h?.what !== 2) return done('bad');
      const i = TORCHES.holders.findIndex((p, n) => near(x, y, p, TORCHES.reach) && !(this.torches & (1 << n)));
      if (i < 0) return done('far');
      this.torches |= 1 << i;
      this.hands.delete(slot);
      return done('ok', this.torches === 7 ? [{ k: 'point', id: 18 }] : []);
    }
    if (name === 'accuse') {
      if (seen(23) || !seen(21) || !seen(22)) return done('locked');
      if (T < this.accuseAt) return done('cooldown');
      if (`${a}:${b}` !== ACCUSE.answer) {
        this.accuseAt = T + ACCUSE.cooldownMs;
        return done('bad');
      }
      return done('ok', [{ k: 'point', id: 23 }]);
    }
    return done('bad');
  }

  bridgeDown(T: number) {
    return T < this.bridgeUntil;
  }

  platformUp(T: number) {
    return Math.floor(T / RACE.platformMs) % 2 === 0;
  }

  private wall(x: number, y: number, T: number) {
    const m = RACE.radius;
    return ([[-m, -m], [m, -m], [-m, m], [m, m]] as const).some(([dx, dy]) => raceTile(x + dx, y + dy) === '#');
  }

  /** Шаг по трассе: стены, рычаг, вода (по центру тела), флаги по порядку. Вызывается и стоящему: плот может уйти из-под ног. */
  step(slot: number, ang: number, dist: number, T: number): TrialEvent[] {
    const c = this.race.get(slot);
    const out: TrialEvent[] = [];
    if (!c) return out;
    const nx = c.x + Math.cos(ang) * dist;
    const ny = c.y + Math.sin(ang) * dist;
    if (dist > 0 && !this.wall(nx, c.y, T)) c.x = nx;
    if (dist > 0 && !this.wall(c.x, ny, T)) c.y = ny;
    const t = raceTile(c.x, c.y);
    if (t === 'L') this.bridgeUntil = T + RACE.bridgeMs;
    if (t === '~' || (t === 'p' && !this.platformUp(T)) || (t === 'b' && !this.bridgeDown(T))) {
      [c.x, c.y] = raceCell(c.flag ? String(c.flag) : 'S');
      out.push({ k: 'fall', slot });
      return out;
    }
    const flag = '123'.indexOf(t) + 1;
    if (flag === c.flag + 1) {
      c.flag = flag;
      out.push({ k: 'point', id: 11 + flag });
      if (flag === 3) {
        const first = T <= this.rabbitAt;
        out.push({ k: 'finish', first });
        if (first) out.push({ k: 'ach', id: 'hareRacer' });
        for (const s of [...this.race.keys()]) {
          this.race.delete(s);
          out.push({ k: 'move', slot: s, x: RACE.out[0], y: RACE.out[1], inside: false });
        }
      }
    }
    return out;
  }

  /** [вынесенные ящики, колена (4 числа), луна, зеркала, факелы, мостик опущен, плоты есть, на трассе (маска), (слот, 1 гниль | 2 факел, номер ящика)...]. */
  row(T: number): number[] {
    const out = [this.rot, ...this.valves, this.moon, this.mirrors, this.torches, this.bridgeDown(T) ? 1 : 0, this.platformUp(T) ? 1 : 0, [...this.race.keys()].reduce((m, s) => m | (1 << s), 0)];
    for (const [slot, h] of this.hands) out.push(slot, h.what, h.rot);
    return out;
  }
}
