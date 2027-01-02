/**
 * Подводная сцена подэтапа 5.3/5.4 (разрез у борта): спасение тонущего и бой с кальмаром. Состояние приходит с сервера строками
 * `Iq` (спасение) и `Oq` (кальмар) раз в 100 мс; здесь разбор, доступные действия и весь рисунок разреза.
 */
import { drawSheep } from "./tutorial/intro/cinematic/crew";
import { glow, mix, TAU } from "./tutorial/intro/cinematic/iso";
import { anchor, cabinBoy, fish, seabed, wreck } from "./cutscenes/seaScenes";

/** Зеркало `DIVE` сервера. */
export const DIVE = { halfW: 380, depth: 560, surface: 10, grab: 46, chain: 26 } as const;
/** Клад на дне, к нему цепляют крюк лебёдки. */
export const HOARD = { x: 0, d: 540, r: 60 } as const;
/** Гарпун: скорость и дальность (зеркало `SQUID.spear`). */
export const SPEAR = { speed: 430, range: 340 } as const;
/** Изготовление у верфи (зеркало `DIVE_GEAR`). */
export const DIVE_GEAR = { suit: { l: 10, i: 8 }, spears: { w: 3, i: 3 }, spearsBatch: 10, spearsMax: 200 } as const;
/** Место крушения: нырять из шлюпки можно, пока корабль рядом (зеркало `ROUTE_ZONES.wreck`). */
export const WRECK_ZONE = { x: -1900, y: 4200, r: 460 } as const;
/** Строки идут раз в 100 мс: дольше тишины - сцены больше нет. */
const STALE_MS = 700;
const STRUGGLE_HITS = 6;

export interface DiverView {
  slot: number;
  x: number;
  d: number;
  /** Воздух, 0..100. */
  air: number;
  look: number;
}

export interface RescueView {
  victim: number;
  x: number;
  d: number;
  carrier: number;
  tied: boolean;
  tying: boolean;
  divers: DiverView[];
  at: number;
}

export interface SquidView {
  hp: number;
  max: number;
  phase: number;
  x: number;
  d: number;
  open: boolean;
  ink: boolean;
  current: number;
  grabbed: number;
  tentacle: number;
  divers: DiverView[];
  at: number;
}

export function parseRescue(e: readonly unknown[], now: number): RescueView {
  const n = (i: number) => Number(e[i]) || 0;
  const divers: DiverView[] = [];
  for (let i = 7; i + 3 < e.length; i += 4) divers.push({ slot: n(i), x: n(i + 1), d: n(i + 2), air: n(i + 3), look: 1 });
  return { victim: n(1), x: n(2), d: n(3), carrier: n(4), tied: n(5) === 1, tying: n(6) === 1, divers, at: now };
}

export function parseSquid(e: readonly unknown[], now: number): SquidView {
  const n = (i: number) => Number(e[i]) || 0;
  const divers: DiverView[] = [];
  for (let i = 11; i + 4 < e.length; i += 5) divers.push({ slot: n(i), x: n(i + 1), d: n(i + 2), air: n(i + 3), look: n(i + 4) < 0 ? -1 : 1 });
  return { hp: n(1), max: n(2), phase: n(3), x: n(4), d: n(5), open: n(6) === 1, ink: n(7) === 1, current: n(8), grabbed: n(9), tentacle: n(10), divers, at: now };
}

type Fx =
  | { kind: "warn"; grab: boolean; x: number; d: number; r: number; at: number; ms: number }
  | { kind: "harpoon"; x: number; d: number; dx: number; dd: number; at: number }
  | { kind: "hit"; x: number; d: number; at: number };

export type DiveAction = "dive" | "grab" | "tie" | "climb" | "shoot" | "struggle" | "surface" | "hook";

/** Всё подводное состояние одной комнаты: последние строки сервера и живые эффекты. */
export class DiveScene {
  rescue: RescueView | null = null;
  squid: SquidView | null = null;
  fx: Fx[] = [];
  /** Сколько раз уже рванулся из щупалец. */
  struggles = 0;
  winch = 0;
  /** Клад уже на крюке. */
  hooked = false;
  /** Куда смотрит ныряльщик: туда уйдёт гарпун (сервер - по последнему движению). */
  private aim = new Map<number, [number, number]>();
  /** Сглаженные положения для рисунка: ключ - кто. */
  private soft = new Map<string, [number, number]>();
  private drawnAt = 0;

  /** Новая строка боя: по перемещению ныряльщиков запоминаем их прицел. */
  setSquid(next: SquidView) {
    for (const d of next.divers) {
      const was = this.squid?.divers.find((p) => p.slot === d.slot);
      if (!was || next.grabbed === d.slot) continue;
      const len = Math.hypot(d.x - was.x, d.d - was.d);
      // снос течением прицел не поворачивает: берём только заметное движение
      if (len > 6) this.aim.set(d.slot, [(d.x - was.x) / len, (d.d - was.d) / len]);
    }
    this.squid = next;
  }

  private live<T extends { at: number }>(v: T | null, now: number): T | null {
    return v && now - v.at < STALE_MS ? v : null;
  }

  /** Какую сцену сейчас видит овечка в слоте `slot`: она под водой, или null. */
  seenBy(slot: number, now: number): "rescue" | "squid" | null {
    const r = this.live(this.rescue, now);
    if (r && (r.victim === slot || r.divers.some((d) => d.slot === slot))) return "rescue";
    return this.live(this.squid, now)?.divers.some((d) => d.slot === slot) ? "squid" : null;
  }

  /** Овечка в воде: на палубе и в шлюпке её не рисуем и по палубе не ведём. */
  inWater(slot: number, now: number): boolean {
    return this.seenBy(slot, now) !== null;
  }

  rescueNow(now: number) {
    return this.live(this.rescue, now);
  }

  /** Действия своей овечки под водой (те же условия, что у сервера). */
  actions(slot: number, now: number): DiveAction[] {
    const r = this.live(this.rescue, now);
    const me = r?.divers.find((d) => d.slot === slot);
    if (r && me) {
      const out: DiveAction[] = [];
      if (r.carrier < 0 && Math.hypot(me.x - r.x, me.d - r.d) <= DIVE.grab) out.push("grab");
      if (r.carrier === slot && !r.tied && !r.tying && Math.abs(me.x) <= DIVE.chain) out.push("tie");
      if (me.d <= DIVE.surface) out.push("climb");
      return out;
    }
    const q = this.live(this.squid, now);
    const diver = q?.divers.find((d) => d.slot === slot);
    if (!q || !diver) return [];
    // вырваться самому можно, только когда помочь некому
    if (q.grabbed === slot) return q.divers.length > 1 ? [] : ["struggle"];
    const out: DiveAction[] = [];
    if (q.hp > 0) out.push("shoot");
    else if (!this.hooked && Math.hypot(diver.x - HOARD.x, diver.d - HOARD.d) <= HOARD.r) out.push("hook");
    if (diver.d <= DIVE.surface) out.push("surface");
    return out;
  }

  warn(e: readonly unknown[], now: number) {
    const n = (i: number) => Number(e[i]) || 0;
    this.fx.push({ kind: "warn", grab: n(1) === 1, x: n(2), d: n(3), r: n(4), ms: Math.max(100, n(5)), at: now });
  }

  harpoon(e: readonly unknown[], now: number) {
    const n = (i: number) => Number(e[i]) || 0;
    this.fx.push({ kind: "harpoon", x: n(2), d: n(3), dx: n(4), dd: n(5), at: now });
  }

  hit(e: readonly unknown[], now: number) {
    this.fx.push({ kind: "hit", x: Number(e[1]) || 0, d: Number(e[2]) || 0, at: now });
  }

  private ease(key: string, x: number, d: number, k: number): [number, number] {
    const p = this.soft.get(key);
    if (!p || Math.hypot(p[0] - x, p[1] - d) > 160) {
      this.soft.set(key, [x, d]);
      return [x, d];
    }
    p[0] = mix(p[0], x, k);
    p[1] = mix(p[1], d, k);
    return [p[0], p[1]];
  }

  /** Весь кадр под водой вместо мира. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, now: number, slot: number, skins: (slot: number) => number, dpr: number) {
    const r = this.live(this.rescue, now);
    const q = this.live(this.squid, now);
    const divers = (r?.divers.length || r?.victim === slot ? r?.divers : q?.divers) ?? [];
    const k = Math.min(1, (now - this.drawnAt) / 90);
    this.drawnAt = now;
    this.fx = this.fx.filter((f) => now - f.at < (f.kind === "warn" ? f.ms + 250 : f.kind === "harpoon" ? (SPEAR.range / SPEAR.speed) * 1000 : 450));
    const time = now / 1000;

    // камера: на узком экране показываем часть разреза и идём за своей овечкой
    const z = Math.max(Math.min(w / 800, h / 720), Math.min(w, h) / 560);
    const mine = divers.find((d) => d.slot === slot) ?? (r && r.victim === slot ? r : null);
    const [fx, fd] = mine ? this.ease("cam", mine.x, mine.d, k * 0.6) : [0, 280];
    const viewW = w / z;
    const viewH = h / z;
    const camX = viewW >= 800 ? 0 : Math.max(-400 + viewW / 2, Math.min(400 - viewW / 2, fx));
    const camD = viewH >= 760 ? 280 : Math.max(-130 + viewH / 2, Math.min(630 - viewH / 2, fd));
    const X = (x: number) => w / 2 + (x - camX) * z;
    const Y = (d: number) => h / 2 + (d - camD) * z;

    water(c, w, h, X, Y, z, time);
    seabed(c, w, h, Y(DIVE.depth + 20), z);
    wreck(c, X(210), Y(DIVE.depth + 6), z * 0.8, time, 1);
    if (q) hoard(c, X(HOARD.x), Y(HOARD.d + 14), z, time, q.hp <= 0);
    chain(c, X(0), Y(-6), Y(DIVE.depth), z);
    for (let i = 0; i < 12; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = ((((i * 0.137 + time * 0.03 * dir) % 1) + 1) % 1) * 820 - 410;
      fish(c, X(x), Y(70 + ((i * 97) % 420)), (6 + (i % 4) * 2) * z, dir, i % 3 === 0 ? "#f0a64a" : "#9fd2d8");
    }

    if (q) {
      const [sx, sd] = this.ease("squid", q.x, q.d, k);
      squid(c, X(sx), Y(sd), z, time, q);
    }
    if (r) {
      const [vx, vd] = this.ease("victim", r.x, r.d, k);
      const carrier = r.divers.find((d) => d.slot === r.carrier);
      if (carrier && r.tied) rope(c, X(carrier.x), Y(carrier.d), X(vx), Y(vd), z);
      swimmer(c, X(vx), Y(vd), z, time, dpr, r.victim < 0 ? null : skins(r.victim), false, Math.sin(time * 2) * 0.35);
      bubbles(c, X(vx), Y(vd) - 26 * z, z, time, 5);
      if (r.carrier < 0 && r.victim !== slot) ring(c, X(vx), Y(vd), DIVE.grab * z, "255,230,140", time);
      if (r.carrier === slot && !r.tied) ring(c, X(0), Y(vd - 14), DIVE.chain * z * 1.4, "255,190,90", time);
    }
    for (const d of divers) {
      const [x, dd] = this.ease(`d${d.slot}`, d.x, d.d, k);
      const held = q?.grabbed === d.slot;
      if (held) tentacle(c, X(q.x), Y(q.d), X(x), Y(dd), z, time, true);
      swimmer(c, X(x), Y(dd), z, time, dpr, skins(d.slot), true, held ? Math.sin(time * 18) * 0.3 : Math.sin(time * 3 + d.slot) * 0.12);
      if (q && q.hp > 0) {
        gun(c, X(x), Y(dd), z, d.look);
        if (d.slot === slot && !held) aimLine(c, X(x), Y(dd), this.aim.get(slot) ?? [0, 1], z);
      }
      bubbles(c, X(x) + 12 * z, Y(dd) - 30 * z, z, time + d.slot, 3);
      air(c, X(x), Y(dd) - 46 * z, z, d.air, time);
    }

    // напарник бьёт по щупальцу на середине пути от кальмара до схваченного
    const caught = q?.divers.find((d) => d.slot === q.grabbed);
    if (q && caught) {
      const mx = X((caught.x + q.x) / 2);
      const my = Y((caught.d + q.d) / 2);
      ring(c, mx, my, 34 * z, "255,230,140", time);
      bar(c, mx, my - 44 * z, 40 * z, 6 * z, q.tentacle / 3, "#ffd75e");
    }
    if (q && this.hooked) hoist(c, X(HOARD.x), Y(0), Y(HOARD.d - 20), z);
    for (const f of this.fx) {
      const age = now - f.at;
      if (f.kind === "warn") attack(c, X(f.x), Y(f.d), f.r * z, Math.min(1, age / f.ms), f.grab, z, q ? X(q.x) : X(f.x), q ? Y(q.d) : Y(f.d), time);
      else if (f.kind === "harpoon") spear(c, X(f.x + (f.dx * SPEAR.speed * age) / 1e5), Y(f.d + (f.dd * SPEAR.speed * age) / 1e5), f.dx, f.dd, z);
      else {
        glow(c, X(f.x), Y(f.d), (20 + age / 8) * z, "255,240,200", 1 - age / 450);
      }
    }

    if (q?.ink) ink(c, w, h, mine ? X(fx) : w / 2, mine ? Y(fd) : h / 2, z, time);
    if (q && q.current) currents(c, w, h, q.current, z, time);
    if (q && q.hp > 0) bossBar(c, w, z, q);
    if (r && r.victim === slot) glow(c, w / 2, h / 2, Math.max(w, h), "2,14,28", 0.25 + 0.1 * Math.sin(time * 2));
    // мало воздуха - края краснеют
    const me = divers.find((d) => d.slot === slot);
    if (me && me.air < 30) {
      const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(160,20,30,0)");
      g.addColorStop(1, `rgba(160,20,30,${(0.3 + 0.2 * Math.sin(time * 7)) * (1 - me.air / 30)})`);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    if (q?.grabbed === slot) pips(c, w / 2, h * 0.7, z, this.struggles % STRUGGLE_HITS);
  }
}

type P = (v: number) => number;

function water(c: CanvasRenderingContext2D, w: number, h: number, X: P, Y: P, z: number, time: number) {
  const g = c.createLinearGradient(0, Y(0), 0, Y(DIVE.depth));
  g.addColorStop(0, "#3c93ad");
  g.addColorStop(0.4, "#19607f");
  g.addColorStop(1, "#07202f");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    const x = X(-340 + i * 140 + Math.sin(time * 0.6 + i) * 18);
    const ray = c.createLinearGradient(0, Y(0), 0, Y(400));
    ray.addColorStop(0, "rgba(190,240,240,0.15)");
    ray.addColorStop(1, "rgba(190,240,240,0)");
    c.fillStyle = ray;
    c.beginPath();
    c.moveTo(x, Y(0));
    c.lineTo(x + 30 * z, Y(0));
    c.lineTo(x - 40 * z, Y(400));
    c.lineTo(x - 130 * z, Y(400));
    c.fill();
  }
  // небо, волна и днище своего корабля
  c.fillStyle = "#bfe0ec";
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(w, 0);
  for (let x = w; x >= -20; x -= 20) c.lineTo(x, Y(0) + Math.sin(x * 0.04 + time * 2.4) * 4 * z);
  c.fill();
  c.fillStyle = "#5a3b28";
  c.beginPath();
  c.moveTo(X(-330), Y(-56));
  c.quadraticCurveTo(X(-250), Y(34), X(-150), Y(36));
  c.lineTo(X(-40), Y(30));
  c.quadraticCurveTo(X(-16), Y(10), X(-10), Y(-56));
  c.closePath();
  c.fill();
  c.strokeStyle = "#7c5436";
  c.lineWidth = 3 * z;
  for (const d of [-34, -12, 12]) {
    c.beginPath();
    c.moveTo(X(-305 + d), Y(d));
    c.lineTo(X(-22), Y(d));
    c.stroke();
  }
  // трап у борта: по нему выбираются
  c.strokeStyle = "#cfa968";
  c.lineWidth = 2.5 * z;
  for (const x of [22, 46]) {
    c.beginPath();
    c.moveTo(X(x), Y(-60));
    c.lineTo(X(x), Y(18));
    c.stroke();
  }
  for (let d = -50; d <= 16; d += 13) {
    c.beginPath();
    c.moveTo(X(22), Y(d));
    c.lineTo(X(46), Y(d));
    c.stroke();
  }
}

function chain(c: CanvasRenderingContext2D, x: number, top: number, bottom: number, z: number) {
  c.strokeStyle = "#9aa7ad";
  c.lineWidth = 3 * z;
  for (let y = top, i = 0; y < bottom - 30 * z; y += 13 * z, i++) {
    c.beginPath();
    c.ellipse(x, y, (i % 2 ? 2.4 : 5) * z, 8 * z, 0, 0, TAU);
    c.stroke();
  }
  anchor(c, x, bottom - 12 * z, z);
}

/** Овечка в воде: гребёт ножками; ныряльщик - в маске с трубкой, юнга - в своей шапочке. */
function swimmer(c: CanvasRenderingContext2D, x: number, y: number, z: number, time: number, dpr: number, skin: number | null, mask: boolean, tilt: number) {
  const r = 24 * z;
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  if (skin === null) cabinBoy(c, 0, r, r, time, dpr);
  else drawSheep(c, skin, 0, r, r, Math.PI / 2, { time, dpr, step: time * 7, stride: 1, wow: mask ? 0 : 1 });
  if (mask) {
    c.fillStyle = "rgba(150,225,245,0.5)";
    c.strokeStyle = "#e6a23c";
    c.lineWidth = 2.6 * z;
    c.beginPath();
    c.ellipse(0, -r * 0.02, r * 0.5, r * 0.27, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(r * 0.5, 0);
    c.quadraticCurveTo(r * 0.95, -r * 0.1, r * 0.82, -r * 1.05);
    c.stroke();
  }
  c.restore();
}

function gun(c: CanvasRenderingContext2D, x: number, y: number, z: number, look: number) {
  c.strokeStyle = "#5a3b28";
  c.lineWidth = 5 * z;
  c.beginPath();
  c.moveTo(x + look * 10 * z, y + 10 * z);
  c.lineTo(x + look * 34 * z, y + 10 * z);
  c.stroke();
  spear(c, x + look * 48 * z, y + 10 * z, look, 0, z);
}

function aimLine(c: CanvasRenderingContext2D, x: number, y: number, [dx, dy]: [number, number], z: number) {
  c.strokeStyle = "rgba(255,255,255,0.5)";
  c.lineWidth = 2 * z;
  c.setLineDash([4 * z, 10 * z]);
  c.beginPath();
  c.moveTo(x + dx * 36 * z, y + dy * 36 * z);
  c.lineTo(x + dx * 120 * z, y + dy * 120 * z);
  c.stroke();
  c.setLineDash([]);
}

/** Канат лебёдки от борта к крюку на кладе. */
function hoist(c: CanvasRenderingContext2D, x: number, top: number, bottom: number, z: number) {
  c.strokeStyle = "#cfa968";
  c.lineWidth = 4 * z;
  c.beginPath();
  c.moveTo(x + 14 * z, top - 40 * z);
  c.lineTo(x + 14 * z, bottom);
  c.stroke();
  c.strokeStyle = "#5d6a72";
  c.beginPath();
  c.arc(x + 6 * z, bottom, 8 * z, 0, Math.PI);
  c.stroke();
}

function spear(c: CanvasRenderingContext2D, x: number, y: number, dx: number, dd: number, z: number) {
  const n = Math.hypot(dx, dd) || 1;
  const ux = dx / n;
  const uy = dd / n;
  c.strokeStyle = "#dfe7ea";
  c.lineWidth = 2.4 * z;
  c.beginPath();
  c.moveTo(x - ux * 26 * z, y - uy * 26 * z);
  c.lineTo(x, y);
  c.moveTo(x - (ux * 9 - uy * 6) * z, y - (uy * 9 + ux * 6) * z);
  c.lineTo(x, y);
  c.lineTo(x - (ux * 9 + uy * 6) * z, y - (uy * 9 - ux * 6) * z);
  c.stroke();
}

function tentacle(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, z: number, time: number, wrap: boolean) {
  const n = 14;
  let px = x0;
  let py = y0;
  c.lineCap = "round";
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const wave = Math.sin(t * 7 - time * 5) * 20 * z * t * (1 - t) * 2.4;
    const x = mix(x0, x1, t) + wave * 0.5;
    const y = mix(y0, y1, t) + wave;
    c.strokeStyle = i % 2 ? "#b8486a" : "#c9567a";
    c.lineWidth = mix(26, 7, t) * z;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(x, y);
    c.stroke();
    c.fillStyle = "#f2b8c6";
    c.beginPath();
    c.arc(x, y + mix(8, 2, t) * z, mix(4, 1.5, t) * z, 0, TAU);
    c.fill();
    px = x;
    py = y;
  }
  if (!wrap) return;
  c.strokeStyle = "#c9567a";
  c.lineWidth = 7 * z;
  c.beginPath();
  c.ellipse(x1, y1 + 6 * z, 30 * z, 13 * z, Math.sin(time * 6) * 0.2, 0, TAU);
  c.stroke();
}

/** Кальмар: мантия с плавниками, восемь щупалец, глаза; в ярости краснеет, в окно уязвимости светится и закатывает глаза. */
function squid(c: CanvasRenderingContext2D, x: number, y: number, z: number, time: number, q: SquidView) {
  const dead = q.hp <= 0;
  const body = q.phase >= 3 ? "#b52f45" : q.phase === 2 ? "#b8486a" : "#a85a8c";
  const pulse = dead ? 0 : Math.sin(time * (1.5 + q.phase * 0.7));
  if (q.open) glow(c, x, y, 150 * z, "255,220,110", 0.45 + 0.2 * Math.sin(time * 9));
  for (let i = 0; i < 8; i++) {
    const a = (i - 3.5) / 3.5;
    const sway = dead ? 0 : Math.sin(time * 2 + i * 1.3) * 34;
    tentacle(c, x + a * 46 * z, y + 30 * z, x + (a * 150 + sway) * z, y + (dead ? 90 : 120 + Math.cos(time * 1.7 + i) * 26) * z, z * 0.8, time + i, false);
  }
  c.save();
  c.translate(x, y);
  c.scale(1 + pulse * 0.04, 1 - pulse * 0.05);
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(0, -150 * z);
  c.bezierCurveTo(48 * z, -126 * z, 84 * z, -40 * z, 66 * z, 34 * z);
  c.quadraticCurveTo(0, 66 * z, -66 * z, 34 * z);
  c.bezierCurveTo(-84 * z, -40 * z, -48 * z, -126 * z, 0, -150 * z);
  c.fill();
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(side * 30 * z, -120 * z);
    c.quadraticCurveTo(side * (104 + pulse * 10) * z, -112 * z, side * 58 * z, -60 * z);
    c.fill();
  }
  c.fillStyle = "rgba(255,255,255,0.16)";
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(Math.sin(i * 2.4) * 40 * z, (-105 + i * 13) * z, (3 + (i % 3) * 2) * z, 0, TAU);
    c.fill();
  }
  for (const side of [-1, 1]) {
    const ex = side * 30 * z;
    c.fillStyle = "#fff3d6";
    c.beginPath();
    c.ellipse(ex, 2 * z, 21 * z, (dead ? 4 : 18) * z, 0, 0, TAU);
    c.fill();
    if (dead) continue;
    c.fillStyle = "#1d0a12";
    c.beginPath();
    c.arc(ex, (q.open ? -6 : 4) * z, (q.phase >= 3 ? 6 : 9) * z, 0, TAU);
    c.fill();
    // брови: чем злее, тем круче
    c.strokeStyle = "#5a1626";
    c.lineWidth = 6 * z;
    c.beginPath();
    c.moveTo(ex - side * 20 * z, (-22 + q.phase * 4) * z);
    c.lineTo(ex + side * 20 * z, -24 * z);
    c.stroke();
  }
  c.restore();
}

/** Предупреждение об атаке: круг заполняется, удар приходит, когда он полон. */
function attack(c: CanvasRenderingContext2D, x: number, y: number, r: number, k: number, grab: boolean, z: number, sx: number, sy: number, time: number) {
  const color = grab ? "214,90,255" : "255,90,70";
  c.fillStyle = `rgba(${color},0.16)`;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.fillStyle = `rgba(${color},0.3)`;
  c.beginPath();
  c.arc(x, y, r * k, 0, TAU);
  c.fill();
  c.strokeStyle = `rgba(${color},0.95)`;
  c.lineWidth = 2.5 * z;
  c.setLineDash(grab ? [7 * z, 6 * z] : []);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  if (k >= 1) tentacle(c, sx, sy, x, y, z, time, grab);
}

function ink(c: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, z: number, time: number) {
  const g = c.createRadialGradient(x, y, 60 * z, x, y, 260 * z);
  g.addColorStop(0, "rgba(8,6,20,0.1)");
  g.addColorStop(1, "rgba(8,6,20,0.94)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++)
    glow(c, ((i * 0.237 + time * 0.02) % 1) * w, ((i * 0.611) % 1) * h + Math.sin(time + i) * 20, (40 + (i % 5) * 18) * z, "10,6,28", 0.5);
}

function currents(c: CanvasRenderingContext2D, w: number, h: number, dir: number, z: number, time: number) {
  c.strokeStyle = "rgba(190,240,250,0.4)";
  c.lineWidth = 2 * z;
  for (let i = 0; i < 26; i++) {
    const x = ((((i * 0.173 + time * 0.5 * dir) % 1) + 1) % 1) * (w + 160) - 80;
    const y = ((i * 0.377) % 1) * h;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - dir * 30 * z, y - 7 * z, x - dir * 70 * z, y);
    c.stroke();
  }
}

function bar(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, color: string) {
  c.fillStyle = "rgba(6,20,30,0.75)";
  c.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
  c.fillStyle = color;
  c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), h);
}

function air(c: CanvasRenderingContext2D, x: number, y: number, z: number, value: number, time: number) {
  bar(c, x, y, 54 * z, 7 * z, value / 100, value < 30 && Math.sin(time * 9) > 0 ? "#ff6a5a" : value < 30 ? "#ffb04a" : "#7fe0ff");
  c.strokeStyle = "#e8fbff";
  c.lineWidth = 1.6 * z;
  c.beginPath();
  c.arc(x - 37 * z, y + 3.5 * z, 5 * z, 0, TAU);
  c.stroke();
}

/** Полоса здоровья кальмара с отметками фаз; ниже HUD, чтобы не перекрываться с ним. */
function bossBar(c: CanvasRenderingContext2D, w: number, z: number, q: SquidView) {
  const width = Math.min(360, w * 0.6);
  bar(c, w / 2, 96, width, 11, q.max ? q.hp / q.max : 0, q.open ? "#ffd75e" : "#e0526c");
  c.fillStyle = "#fdf6e3";
  for (const f of [1 / 3, 2 / 3]) c.fillRect(w / 2 - width / 2 + width * f - 1, 94, 2, 15);
  c.font = `${Math.round(18 * Math.max(0.8, z))}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("🦑", w / 2 - width / 2 - 18, 102);
}

function pips(c: CanvasRenderingContext2D, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < STRUGGLE_HITS; i++) {
    c.fillStyle = i < n ? "#ffd75e" : "rgba(6,20,30,0.75)";
    c.beginPath();
    c.arc(x + (i - (STRUGGLE_HITS - 1) / 2) * 20 * z, y, 7 * z, 0, TAU);
    c.fill();
  }
}

function ring(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, time: number) {
  c.strokeStyle = `rgba(${color},${0.5 + 0.3 * Math.sin(time * 5)})`;
  c.lineWidth = 2;
  c.setLineDash([6, 6]);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.setLineDash([]);
}

function rope(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, z: number) {
  c.strokeStyle = "#cfa968";
  c.lineWidth = 3 * z;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo((x0 + x1) / 2 + 20 * z, (y0 + y1) / 2 + 14 * z, x1, y1);
  c.stroke();
}

function bubbles(c: CanvasRenderingContext2D, x: number, y: number, z: number, time: number, n: number) {
  c.strokeStyle = "rgba(220,248,255,0.6)";
  c.lineWidth = 1.3 * z;
  for (let i = 0; i < n; i++) {
    const life = (time * 0.7 + i / n) % 1;
    c.beginPath();
    c.arc(x + Math.sin(time * 4 + i) * 6 * z, y - life * 60 * z, (2 + i % 3) * z, 0, TAU);
    c.stroke();
  }
}

/** Клад под мантией кальмара; после победы сияет - можно цеплять крюк. */
function hoard(c: CanvasRenderingContext2D, x: number, y: number, z: number, time: number, free: boolean) {
  glow(c, x, y - 16 * z, (free ? 90 : 46) * z, "255,206,90", free ? 0.5 + 0.2 * Math.sin(time * 3) : 0.25);
  c.fillStyle = "#7a5230";
  c.fillRect(x - 30 * z, y - 30 * z, 60 * z, 32 * z);
  c.fillStyle = "#e6c24a";
  c.fillRect(x - 30 * z, y - 36 * z, 60 * z, 8 * z);
  c.fillRect(x - 5 * z, y - 26 * z, 10 * z, 12 * z);
}
