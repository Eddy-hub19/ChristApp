/**
 * Пассажирские сани: одна овечка тянет за верёвку, другая сидит. Всё движение считает сервер, клиент только сглаживает.
 * Это не сани для спуска с горки (те в kingdom.winter.ts).
 */
export const SLEIGH = {
  /** Длина верёвки, при которой сани начинают ехать, и предел: дальше овечку не пускает. */
  rope: 62,
  ropeMax: 104,
  radius: 30,
  reach: 80,
  cargo: 30,
  /** Замедление тянущей овечки: пустые сани, с грузом, с пассажиром. */
  pull: [0.95, 0.9, 0.84] as const,
  spawn: [1520, 830] as const,
} as const;

export interface SleighPose {
  x: number;
  y: number;
  ang: number;
  cargo: string[];
}

/** Ничего не знает о комнате: проходимость и положение игроков дают снаружи. */
export interface SleighHost {
  player: (slot: number) => { x: number; y: number; online: boolean; free: boolean } | undefined;
  move: (slot: number, x: number, y: number) => void;
  clear: (x: number, y: number) => boolean;
}

export class Sleigh {
  pose: SleighPose | null = null;
  puller = -1;
  rider = -1;
  moving = false;
  private vx = 0;
  private vy = 0;
  private checkIn = 0;

  constructor(private readonly host: SleighHost) {}

  load(saved: SleighPose | undefined) {
    if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return;
    this.pose = { x: saved.x, y: saved.y, ang: Number.isFinite(saved.ang) ? saved.ang : 0, cargo: (saved.cargo ?? []).slice(0, SLEIGH.cargo) };
  }

  serialize(): SleighPose | undefined {
    const p = this.pose;
    return p ? { x: Math.round(p.x), y: Math.round(p.y), ang: Math.round(p.ang * 100) / 100, cargo: [...p.cargo] } : undefined;
  }

  /** Ближайшее свободное место вокруг точки. */
  private park(x: number, y: number): [number, number] | undefined {
    for (const r of [0, 45, 90, 140, 200]) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (this.host.clear(nx, ny)) return [nx, ny];
      }
    }
  }

  build(): boolean {
    if (this.pose) return false;
    const [x, y] = this.park(SLEIGH.spawn[0], SLEIGH.spawn[1]) ?? SLEIGH.spawn;
    this.pose = { x, y, ang: Math.PI * 0.75, cargo: [] };
    return true;
  }

  private stop() {
    this.vx = this.vy = 0;
    this.moving = false;
  }

  /** Пассажир сходит сбоку; `onlyNear` - не дёргать того, кто уже далеко (сел в лодку, умер). */
  unseat() {
    const slot = this.rider;
    this.rider = -1;
    const pose = this.pose;
    const p = this.host.player(slot);
    if (!pose || !p || Math.hypot(p.x - pose.x, p.y - pose.y) > 60) return;
    for (const side of [1, -1]) {
      const x = pose.x - Math.sin(pose.ang) * side * 44;
      const y = pose.y + Math.cos(pose.ang) * side * 44;
      if (this.host.clear(x, y)) return this.host.move(slot, x, y);
    }
  }

  releaseAll() {
    this.puller = -1;
    if (this.rider >= 0) this.unseat();
    this.stop();
  }

  leave(slot: number): boolean {
    if (this.puller === slot) this.puller = -1;
    else if (this.rider === slot) this.unseat();
    else return false;
    return true;
  }

  involved(slot: number) {
    return this.puller === slot || this.rider === slot;
  }

  /** Замедление и предел верёвки для тянущей овечки. */
  speedMul(slot: number): number {
    if (slot !== this.puller || !this.pose) return 1;
    return SLEIGH.pull[this.rider >= 0 ? 2 : this.pose.cargo.length ? 1 : 0];
  }

  tether(slot: number, x: number, y: number): [number, number] {
    const s = this.pose;
    if (slot !== this.puller || !s) return [x, y];
    const d = Math.hypot(x - s.x, y - s.y);
    if (d <= SLEIGH.ropeMax) return [x, y];
    return [s.x + ((x - s.x) / d) * SLEIGH.ropeMax, s.y + ((y - s.y) / d) * SLEIGH.ropeMax];
  }

  /** Возвращает, изменились ли роли. */
  step(dt: number): boolean {
    const s = this.pose;
    this.moving = false;
    if (!s) return false;
    let roles = false;
    let puller = this.puller >= 0 ? this.host.player(this.puller) : undefined;
    if (this.puller >= 0 && (!puller?.online || !puller.free || Math.hypot(puller.x - s.x, puller.y - s.y) > SLEIGH.ropeMax * 2)) {
      this.puller = -1;
      puller = undefined;
      roles = true;
    }
    const rider = this.rider >= 0 ? this.host.player(this.rider) : undefined;
    if (this.rider >= 0 && (!rider?.online || !rider.free)) {
      this.unseat();
      roles = true;
    }
    const sec = dt / 1000;
    const d = puller ? Math.hypot(puller.x - s.x, puller.y - s.y) : 0;
    if (puller && d > SLEIGH.rope) {
      this.vx = ((puller.x - s.x) / d) * ((d - SLEIGH.rope) / sec);
      this.vy = ((puller.y - s.y) / d) * ((d - SLEIGH.rope) / sec);
    } else {
      // инерция: докатываются и останавливаются
      const k = Math.exp(-sec * 4);
      this.vx *= k;
      this.vy *= k;
    }
    if (Math.hypot(this.vx, this.vy) < 4) this.vx = this.vy = 0;
    else {
      const x = s.x + this.vx * sec;
      const y = s.y + this.vy * sec;
      const to = this.host.clear(x, y) ? [x, y] : this.host.clear(x, s.y) ? [x, s.y] : this.host.clear(s.x, y) ? [s.x, y] : null;
      const dx = to ? to[0] - s.x : 0;
      const dy = to ? to[1] - s.y : 0;
      if (!to || Math.hypot(dx, dy) < 0.3) this.vx = this.vy = 0;
      else {
        const da = Math.atan2(Math.sin(Math.atan2(dy, dx) - s.ang), Math.cos(Math.atan2(dy, dx) - s.ang));
        s.ang += da * Math.min(1, sec * 6);
        s.x = to[0];
        s.y = to[1];
        this.moving = true;
      }
    }
    if (this.rider >= 0) this.host.move(this.rider, s.x, s.y);
    // построили дом поверх стоящих саней - переставляем (проверяем изредка)
    this.checkIn -= dt;
    if (this.puller < 0 && this.checkIn <= 0) {
      this.checkIn = 2000;
      if (!this.host.clear(s.x, s.y)) {
        const at = this.park(s.x, s.y) ?? this.park(SLEIGH.spawn[0], SLEIGH.spawn[1]);
        if (at) {
          [s.x, s.y] = at;
          this.moving = true;
          if (this.rider >= 0) this.host.move(this.rider, s.x, s.y);
        }
      }
    }
    return roles;
  }
}
