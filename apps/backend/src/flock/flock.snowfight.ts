import { FESTIVE_SKIN_IDS, FLOCK_CONFIG, TEAM_SHEEP, TEAM_WOLF, teamViewRadius } from './flock.config';
import type { FlockWorld, Player, Rng } from './flock.engine';
import { radiusOf } from './flock.engine';
import { castleMap, enemyOf, type CastleMapGeom, type TeamEvent, type TeamPhase, type TeamRules, type TeamSettlement, type TeamSummary, type TeamSummaryRow } from './flock.castles';

const S = FLOCK_CONFIG.snowFight;
const W = FLOCK_CONFIG.worldSize;
const BONUS_KINDS = S.bonuses.kinds;
/** Відлік до нового матчу після «Зіграти ще раз». */
const AGAIN_COUNTDOWN_MS = 3000;

/** Спільний інтерфейс командного матчу для менеджера: «Замки» (CastleMatch) і «Снежки» (SnowMatch). */
export interface TeamMatch {
  readonly rules: TeamRules;
  readonly phase: TeamPhase;
  /** true - «Снежки» (кнопка «Кинуть» кидає сніжок). */
  readonly fight: boolean;
  humans(team: number): number;
  botsOf(team: number): number[];
  teamOf(pid: number): number;
  add(p: Player, team: number, userId: string | null): void;
  remove(pid: number): void;
  wantedBots(team: number): number;
  lobby(): { sheep: number; wolves: number; phase: number; leftMs: number };
  canJoin(team: number): 'ok' | 'team_full' | 'team_unbalanced';
  noteInput(pid: number, angle: number, power: number): void;
  hiddenFrom(viewerTeam: number, pid: number): boolean;
  step(dt: number): void;
  collect(): void;
  drain(): TeamEvent[];
  takeEnd(): { summary: TeamSummary; settlement: TeamSettlement } | null;
  state(viewerPid: number): object;
  welcome(team: number): object;
  botSkin(team: number): number;
  thinkBot(p: Player): void;
  throwStone(pid: number): void;
  /** «Зіграти ще раз» після кінця матчу: одразу новий матч (короткий відлік) без очікування паузи підсумків. */
  playAgain(pid: number): void;
}

type BonusKind = 'rapid' | 'speed' | 'triple' | 'shield' | 'heal';

interface SP {
  pid: number;
  team: number;
  bot: boolean;
  userId: string | null;
  /** Скільки влучань уже отримано (0..hitsToKill-1). */
  hits: number;
  respawnUntil: number;
  fireAt: number;
  rapidUntil: number;
  speedUntil: number;
  tripleUntil: number;
  /** Скільки влучань завдав / скільки овець вибив / скільки бонусів підібрав. */
  landed: number;
  kos: number;
  bonuses: number;
  actions: number;
  moved: number;
  lastAngle: number;
  lastPower: number;
  lastX: number;
  lastY: number;
  guard: boolean;
  /** Бот: напрямок обходу (±1) і до якого часу не змінюємо. */
  strafe: number;
  strafeUntil: number;
}

interface Bonus {
  id: number;
  x: number;
  y: number;
  kind: BonusKind;
  expiresAt: number;
}

/**
 * Матч «Снежки»: 5 на 5. Кожен гравець витримує hitsToKill влучань сніжками (маса зменшується), далі відроджується в
 * крижаному замку; кожна загибель вівці відколює шматок від замку її команди. Усі шматки впали - команда програла.
 * Сніжки летять рушієм (world.fireFightShot), попадання вирішує цей матч (rules.fight).
 */
export class SnowMatch implements TeamMatch {
  readonly fight = true;
  readonly geom: CastleMapGeom;
  phase: TeamPhase = 0;
  /** Шматків замка в кожної команди. */
  readonly hp: [number, number] = [S.pieces, S.pieces];
  /** Скільки овець вибила команда. */
  readonly score: [number, number] = [0, 0];
  private readonly sps = new Map<number, SP>();
  private bonuses: Bonus[] = [];
  private nextBonusId = 1;
  private bonusAt = 0;
  private countAt = 0;
  private matchStart = 0;
  private endAt = 0;
  private matchNo = 0;
  private matchId = '';
  private humanMs: [number, number] = [0, 0];
  private events: TeamEvent[] = [];
  private acc: TeamEvent[] = [];
  private pendingEnd: { summary: TeamSummary; settlement: TeamSettlement } | null = null;
  private pendingEvents: { t: number }[] = [];
  private lastWin = 0;

  constructor(
    private readonly world: FlockWorld,
    private readonly rng: Rng,
  ) {
    this.geom = castleMap('snow');
  }

  readonly rules: TeamRules = {
    mass: S.playerMass,
    viewRadius: teamViewRadius(),
    spawnPoint: (p) => this.spawnPoint(p.team, p.id),
    speed: (p) => this.speedOf(p),
    fight: {
      hitPad: S.ball.hitPad,
      canHit: (shooterPid, victim) => {
        const a = this.sps.get(shooterPid);
        const b = this.sps.get(victim.id);
        return !!a && !!b && a.team !== b.team && this.phase === 2 && b.respawnUntil === 0;
      },
      onHit: (shooterPid, victim) => this.hit(shooterPid, victim),
    },
  };

  // ---------- склад ----------
  humans(team: number) {
    let n = 0;
    for (const sp of this.sps.values()) if (!sp.bot && sp.team === team) n++;
    return n;
  }

  botsOf(team: number): number[] {
    const out: number[] = [];
    for (const sp of this.sps.values()) if (sp.bot && sp.team === team) out.push(sp.pid);
    return out;
  }

  teamOf(pid: number) {
    return this.sps.get(pid)?.team ?? 0;
  }

  add(p: Player, team: number, userId: string | null) {
    const bot = userId === null;
    const c = p.cells[0];
    const mates = bot ? this.botsOf(team).map((id) => this.sps.get(id)!) : [];
    this.sps.set(p.id, {
      pid: p.id,
      team,
      bot,
      userId,
      hits: 0,
      respawnUntil: 0,
      fireAt: 0,
      rapidUntil: 0,
      speedUntil: 0,
      tripleUntil: 0,
      landed: 0,
      kos: 0,
      bonuses: 0,
      actions: 0,
      moved: 0,
      lastAngle: 0,
      lastPower: 0,
      lastX: c?.x ?? 0,
      lastY: c?.y ?? 0,
      guard: bot && mates.filter((m) => m.guard).length < S.bots.guards,
      strafe: this.rng() < 0.5 ? 1 : -1,
      strafeUntil: 0,
    });
  }

  remove(pid: number) {
    this.sps.delete(pid);
  }

  wantedBots(team: number) {
    if (this.phase === 0) return 0;
    return Math.max(0, S.teamSize - this.humans(team));
  }

  lobby() {
    return { sheep: this.humans(TEAM_SHEEP), wolves: this.humans(TEAM_WOLF), phase: this.phase, leftMs: this.leftMs() };
  }

  canJoin(team: number): 'ok' | 'team_full' | 'team_unbalanced' {
    const mine = this.humans(team);
    if (mine >= S.maxTeamSize) return 'team_full';
    if (mine - this.humans(enemyOf(team)) >= FLOCK_CONFIG.teamMode.balanceGap) return 'team_unbalanced';
    return 'ok';
  }

  noteInput(pid: number, angle: number, power: number) {
    const sp = this.sps.get(pid);
    if (!sp || this.phase !== 2) return;
    const da = Math.abs(Math.atan2(Math.sin(angle - sp.lastAngle), Math.cos(angle - sp.lastAngle)));
    if (da > 0.12 || Math.abs(power - sp.lastPower) > 0.25) sp.actions++;
    sp.lastAngle = angle;
    sp.lastPower = power;
  }

  hiddenFrom() {
    return false;
  }

  /** Боти «Снежков» - только в праздничных скинах. */
  private botSkinN = -1;
  /** По кругу со случайным стартом: соседние боты не получают один и тот же скин, пока набор не кончится. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  botSkin(_team: number) {
    if (this.botSkinN < 0) this.botSkinN = Math.floor(this.rng() * FESTIVE_SKIN_IDS.length);
    return FESTIVE_SKIN_IDS[this.botSkinN++ % FESTIVE_SKIN_IDS.length];
  }

  // ---------- геометрія й правила ----------
  private castleOf(team: number) {
    return this.geom.castles[team - 1];
  }

  spawnPoint(team: number, pid: number) {
    const c = this.castleOf(team);
    const toward = Math.atan2(W / 2 - c.y, W / 2 - c.x);
    const k = (pid % 5) - 2;
    const along = 150 + (pid % 3) * 26;
    const px = Math.cos(toward + Math.PI / 2);
    const py = Math.sin(toward + Math.PI / 2);
    return { x: c.x + Math.cos(toward) * along + px * k * 52, y: c.y + Math.sin(toward) * along + py * k * 52 };
  }

  private speedOf(p: Player) {
    const sp = this.sps.get(p.id);
    if (!sp || sp.respawnUntil > 0 || p.paused) return 0;
    return S.playerSpeed * (this.world.now < sp.speedUntil ? S.bonuses.speedMul : 1);
  }

  // ---------- крок ----------
  private leftMs(): number {
    const now = this.world.now;
    if (this.phase === 1) return Math.max(0, this.countAt - now);
    if (this.phase === 2) return Math.max(0, this.matchStart + S.matchMs - now);
    if (this.phase === 3) return Math.max(0, this.endAt - now);
    return 0;
  }

  private startCondition() {
    return this.humans(TEAM_SHEEP) + this.humans(TEAM_WOLF) > 0;
  }

  private resetMatch() {
    this.hp[0] = this.hp[1] = S.pieces;
    this.score[0] = this.score[1] = 0;
    this.bonuses = [];
    this.humanMs = [0, 0];
    for (const sp of this.sps.values()) {
      sp.hits = 0;
      sp.respawnUntil = 0;
      sp.fireAt = 0;
      sp.rapidUntil = sp.speedUntil = sp.tripleUntil = 0;
      sp.landed = sp.kos = sp.bonuses = 0;
      sp.actions = 0;
      sp.moved = 0;
      const p = this.world.players.get(sp.pid);
      if (p) {
        this.world.respawn(p);
        const c = p.cells[0];
        if (c) {
          sp.lastX = c.x;
          sp.lastY = c.y;
        }
      }
    }
  }

  private startMatch() {
    this.matchNo++;
    this.matchId = `${this.matchNo}-${Math.floor(this.rng() * 1e9).toString(36)}-${Date.now().toString(36)}`;
    this.resetMatch();
    this.phase = 2;
    this.matchStart = this.world.now;
    this.bonusAt = this.world.now + 3000;
    this.events.length = 0;
  }

  step(dt: number) {
    const w = this.world;
    const now = w.now;
    this.events.length = 0;
    if (this.phase === 0) {
      if (this.startCondition()) {
        this.phase = 1;
        this.countAt = now + S.countdownMs;
      }
    } else if (this.phase === 1) {
      if (!this.startCondition()) this.phase = 0;
      else if (now >= this.countAt) this.startMatch();
    } else if (this.phase === 3) {
      if (now >= this.endAt) {
        this.phase = 0;
        this.resetMatch();
      }
    }
    if (this.phase === 2) this.stepPlay(dt);
    else this.trackMovement(false);
  }

  private trackMovement(count: boolean) {
    for (const sp of this.sps.values()) {
      const c = this.world.players.get(sp.pid)?.cells[0];
      if (!c) continue;
      if (count) {
        const d = Math.hypot(c.x - sp.lastX, c.y - sp.lastY);
        if (d < 150) sp.moved += d;
      }
      sp.lastX = c.x;
      sp.lastY = c.y;
    }
  }

  private stepPlay(dt: number) {
    const w = this.world;
    const now = w.now;
    this.trackMovement(true);
    for (const team of [TEAM_SHEEP, TEAM_WOLF]) if (this.humans(team) > 0) this.humanMs[team - 1] += dt * 1000;
    for (const sp of this.sps.values()) if (sp.respawnUntil > 0 && now >= sp.respawnUntil) sp.respawnUntil = 0;

    // бонуси: поява, зникнення, підбір
    if (now >= this.bonusAt) {
      this.bonusAt = now + S.bonuses.everyMs;
      if (this.bonuses.length < S.bonuses.max) this.spawnBonus();
    }
    for (let i = this.bonuses.length - 1; i >= 0; i--) {
      const b = this.bonuses[i];
      if (now >= b.expiresAt) {
        this.bonuses.splice(i, 1);
        continue;
      }
      for (const sp of this.sps.values()) {
        if (sp.respawnUntil > 0) continue;
        const c = w.players.get(sp.pid)?.cells[0];
        if (!c || Math.hypot(c.x - b.x, c.y - b.y) > radiusOf(c.mass) + S.bonuses.pickupReach) continue;
        this.applyBonus(sp, b.kind);
        sp.bonuses++;
        this.events.push({ k: 'bonus', p: sp.pid, t: BONUS_KINDS.indexOf(b.kind) });
        this.bonuses.splice(i, 1);
        break;
      }
    }

    if (this.hp[0] <= 0 || this.hp[1] <= 0) {
      this.endMatch(this.hp[0] <= 0 ? TEAM_WOLF : TEAM_SHEEP);
      return;
    }
    if (now - this.matchStart >= S.matchMs) {
      const a = this.hp[0];
      const b = this.hp[1];
      this.endMatch(a > b ? TEAM_SHEEP : b > a ? TEAM_WOLF : this.score[0] > this.score[1] ? TEAM_SHEEP : this.score[1] > this.score[0] ? TEAM_WOLF : 0);
    }
  }

  private spawnBonus() {
    const w = this.world;
    for (let tries = 0; tries < 30; tries++) {
      const x = 260 + this.rng() * (W - 520);
      const y = 260 + this.rng() * (W - 520);
      if (this.geom.castles.some((k) => Math.hypot(x - k.x, y - k.y) < k.r)) continue;
      if (w.thorns.some((t) => Math.hypot(x - t.x, y - t.y) < radiusOf(t.mass) + 40)) continue;
      if (this.bonuses.some((b) => Math.hypot(x - b.x, y - b.y) < 260)) continue;
      const kind = BONUS_KINDS[Math.floor(this.rng() * BONUS_KINDS.length)] as BonusKind;
      this.bonuses.push({ id: this.nextBonusId++ % 65535 || 1, x: Math.round(x), y: Math.round(y), kind, expiresAt: w.now + S.bonuses.lifetimeMs });
      return;
    }
  }

  private applyBonus(sp: SP, kind: BonusKind) {
    const w = this.world;
    const until = w.now + S.bonuses.effectMs;
    if (kind === 'rapid') sp.rapidUntil = until;
    else if (kind === 'speed') sp.speedUntil = until;
    else if (kind === 'triple') sp.tripleUntil = until;
    else if (kind === 'shield') {
      const p = w.players.get(sp.pid);
      if (p) p.effects.shield = w.now + S.bonuses.shieldMs;
    } else {
      sp.hits = 0;
      this.setMass(sp);
    }
  }

  private massFor(sp: SP) {
    return S.playerMass * (1 - sp.hits * S.massStep);
  }

  private setMass(sp: SP) {
    const c = this.world.players.get(sp.pid)?.cells[0];
    if (c) c.mass = this.massFor(sp);
  }

  /** Кнопка «Зіграти ще раз»: з підсумків (3) або очікування (0/1) - свіжий матч за AGAIN_COUNTDOWN_MS. Під час гри ігнорується. */
  playAgain(pid: number) {
    if (!this.sps.has(pid) || this.phase === 2) return;
    const now = this.world.now;
    if (this.phase === 3) this.resetMatch();
    if (this.phase === 3 || this.phase === 0) {
      this.phase = 1;
      this.countAt = now + AGAIN_COUNTDOWN_MS;
    } else this.countAt = Math.min(this.countAt, now + AGAIN_COUNTDOWN_MS);
  }

  // ---------- бій ----------
  /** Кинути сніжок (кнопка / F / бот): перезарядка, потрійний бонус - три сніжки віялом. Автонаведення для людей у конусі. */
  throwStone(pid: number) {
    const sp = this.sps.get(pid);
    if (!sp || this.phase !== 2 || sp.respawnUntil > 0) return;
    const p = this.world.players.get(pid);
    if (!p) return;
    this.fire(sp, p, this.aimAt(sp, p, p.angle));
  }

  private aimAt(sp: SP, p: Player, angle: number): number {
    const me = p.cells[0];
    if (!me) return angle;
    let best = angle;
    let bestD = Infinity;
    for (const o of this.sps.values()) {
      if (o.team === sp.team || o.respawnUntil > 0) continue;
      const c = this.world.players.get(o.pid)?.cells[0];
      if (!c) continue;
      const d = Math.hypot(c.x - me.x, c.y - me.y);
      if (d > S.ball.range || d >= bestD) continue;
      const a = Math.atan2(c.y - me.y, c.x - me.x);
      const da = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)));
      if (da > S.ball.aimCone) continue;
      bestD = d;
      best = a;
    }
    return best;
  }

  private fire(sp: SP, p: Player, angle: number) {
    const now = this.world.now;
    if (now < sp.fireAt) return;
    sp.fireAt = now + S.ball.cooldownMs * (now < sp.rapidUntil ? 0.5 : 1);
    const spread = now < sp.tripleUntil ? [-S.bonuses.tripleSpread, 0, S.bonuses.tripleSpread] : [0];
    for (const d of spread) this.world.fireFightShot(p, angle + d, S.ball.speed, S.ball.range);
    this.events.push({ k: 'throw', p: sp.pid, t: sp.team });
  }

  /** Попадання: щит і відродження не пробиваються (false). Останнє влучання - вівця відроджується, замок команди втрачає шматок. */
  private hit(shooterPid: number, victim: Player): boolean {
    const w = this.world;
    const a = this.sps.get(shooterPid);
    const b = this.sps.get(victim.id);
    if (!a || !b || b.respawnUntil > 0 || w.isShielded(victim)) return false;
    a.landed++;
    b.hits++;
    if (b.hits < S.hitsToKill) {
      this.setMass(b);
      return true;
    }
    a.kos++;
    this.score[a.team - 1]++;
    this.hp[b.team - 1] = Math.max(0, this.hp[b.team - 1] - 1);
    this.events.push({ k: 'castle', p: b.pid, t: b.team });
    this.sendHome(b, victim);
    return true;
  }

  private sendHome(sp: SP, p: Player) {
    const spot = this.spawnPoint(sp.team, sp.pid);
    const c = p.cells[0];
    sp.hits = 0;
    sp.rapidUntil = sp.speedUntil = sp.tripleUntil = 0;
    if (c) {
      c.x = spot.x;
      c.y = spot.y;
      c.mass = this.massFor(sp);
      sp.lastX = spot.x;
      sp.lastY = spot.y;
    }
    p.power = 0;
    sp.respawnUntil = this.world.now + S.respawnMs;
    p.effects.shield = this.world.now + S.respawnMs + S.respawnShieldMs;
  }

  private endMatch(win: number) {
    const w = this.world;
    this.phase = 3;
    this.endAt = w.now + S.endHoldMs;
    this.lastWin = win;
    for (const sp of this.sps.values()) sp.respawnUntil = 0;
    const rows: TeamSummaryRow[] = [];
    for (const sp of this.sps.values()) {
      const p = w.players.get(sp.pid);
      rows.push({ n: p?.name ?? '', t: sp.team, b: sp.bot ? 1 : 0, d: sp.landed, c: sp.kos, s: sp.bonuses });
    }
    rows.sort((x, y) => x.t - y.t || y.c - x.c || y.d - x.d);
    const summary: TeamSummary = { win, sc: [this.score[0], this.score[1]], hp: [this.hp[0], this.hp[1]], rows, restartMs: S.endHoldMs };
    const settlement: TeamSettlement = {
      matchId: this.matchId,
      win,
      durationMs: w.now - this.matchStart,
      humanMs: [this.humanMs[0], this.humanMs[1]],
      players: [...this.sps.values()]
        .filter((sp) => !sp.bot && sp.userId)
        .map((sp) => ({ pid: sp.pid, userId: sp.userId as string, team: sp.team, actions: sp.actions, moved: Math.round(sp.moved) })),
    };
    this.pendingEnd = { summary, settlement };
  }

  takeEnd() {
    const e = this.pendingEnd;
    this.pendingEnd = null;
    return e;
  }

  // ---------- повідомлення клієнтам ----------
  state(viewerPid: number) {
    const w = this.world;
    const me = this.sps.get(viewerPid);
    const team = me?.team ?? 0;
    const tm: [number, number][] = [];
    const al: [number, number, number][] = [];
    for (const sp of this.sps.values()) {
      tm.push([sp.pid, sp.team]);
      const c = w.players.get(sp.pid)?.cells[0];
      if (c && sp.team === team && sp.pid !== viewerPid) al.push([sp.pid, Math.round(c.x), Math.round(c.y)]);
    }
    const ev: { k: string; p: number; t: number }[] = this.acc.map((e) => ({ k: e.k, p: e.p, t: e.t }));
    if (this.pendingEvents.length && team) {
      for (const e of this.pendingEvents) ev.push({ k: e.t === 0 ? 'draw' : e.t === team ? 'win' : 'lose', p: 0, t: e.t });
    }
    const left = (until: number) => (me && until > w.now ? Math.round(until - w.now) : 0);
    return {
      ph: this.phase,
      left: Math.round(this.leftMs()),
      sc: [this.score[0], this.score[1]],
      hp: [this.hp[0], this.hp[1]],
      st: [0, 0],
      hu: [this.humans(TEAM_SHEEP), this.humans(TEAM_WOLF)],
      tm,
      cr: [],
      ls: [],
      al,
      sp: 0,
      rs: me && me.respawnUntil > 0 ? Math.round(me.respawnUntil - w.now) : 0,
      fl: 0,
      ev,
      /** Бонуси на полі: [id, x, y, вид (індекс у bonuses.kinds), мс до зникнення]. */
      bn: this.bonuses.map((b) => [b.id, b.x, b.y, BONUS_KINDS.indexOf(b.kind), Math.round(b.expiresAt - w.now)]),
      /** Мої влучання (0..hits-1) і мс дії бонусів: [rapid, speed, triple]. */
      ht: me?.hits ?? 0,
      bf: me ? [left(me.rapidUntil), left(me.speedUntil), left(me.tripleUntil)] : [0, 0, 0],
    };
  }

  collect() {
    for (const e of this.events) this.acc.push(e);
    if (this.phase === 3 && this.pendingEnd) this.pendingEvents = [{ t: this.lastWin }];
  }

  drain(): TeamEvent[] {
    const out = this.acc;
    this.acc = [];
    this.pendingEvents = [];
    return out;
  }

  welcome(team: number) {
    const g = this.geom;
    return {
      team,
      river: g.river,
      castles: g.castles,
      steal: 0,
      speed: S.playerSpeed,
      mass: S.playerMass,
      carrySlow: 0,
      waterSlow: 0,
      seed: g.seed,
      world: W,
      kind: g.kind,
      fallMs: 0,
      mudSlow: 0,
      /** «Снежки»: влучань до загибелі, шматків замка, види бонусів (порядок = індекс у `bn`). */
      fight: { hits: S.hitsToKill, pieces: S.pieces, bonuses: [...BONUS_KINDS], speedMul: S.bonuses.speedMul },
    };
  }

  // ---------- ШІ ботів ----------
  thinkBot(p: Player) {
    const sp = this.sps.get(p.id);
    const c = p.cells[0];
    if (!sp || !c || p.paused) return;
    const w = this.world;
    if (this.phase !== 2 || sp.respawnUntil > 0) {
      p.power = 0;
      return;
    }
    const B = S.bots;
    if ((w.tickNo + p.id) % FLOCK_CONFIG.botThinkEvery !== 0) return;
    const own = this.castleOf(sp.team);
    const foeCastle = this.castleOf(enemyOf(sp.team));

    // найближчий живий ворог
    let foe: { x: number; y: number; d: number } | null = null;
    for (const o of this.sps.values()) {
      if (o.team === sp.team || o.respawnUntil > 0) continue;
      const oc = w.players.get(o.pid)?.cells[0];
      if (!oc) continue;
      const d = Math.hypot(oc.x - c.x, oc.y - c.y);
      if (!foe || d < foe.d) foe = { x: oc.x, y: oc.y, d };
    }

    // бонус поруч - бере (захисник - лише біля замка)
    let bonus: Bonus | null = null;
    let bd: number = B.bonusSeek;
    for (const b of this.bonuses) {
      const d = Math.hypot(b.x - c.x, b.y - c.y);
      if (d < bd && (!sp.guard || Math.hypot(b.x - own.x, b.y - own.y) < B.guardRadius + 160)) {
        bd = d;
        bonus = b;
      }
    }

    let tx: number;
    let ty: number;
    if (foe && foe.d < B.aimRange) {
      // у зоні кидка: тримаємо дистанцію, крутимось боком і кидаємо
      const toFoe = Math.atan2(foe.y - c.y, foe.x - c.x);
      if (w.now >= sp.strafeUntil) {
        sp.strafe = this.rng() < 0.5 ? 1 : -1;
        sp.strafeUntil = w.now + 700 + this.rng() * 900;
      }
      const away = foe.d < B.keepDistance ? -0.7 : 0.35;
      const dir = toFoe + sp.strafe * (Math.PI / 2) * 0.75;
      tx = c.x + Math.cos(dir) * 200 + Math.cos(toFoe) * 200 * away;
      ty = c.y + Math.sin(dir) * 200 + Math.sin(toFoe) * 200 * away;
      if (w.now >= sp.fireAt + (B.fireCooldownMs - S.ball.cooldownMs)) {
        const jitter = (this.rng() - 0.5) * 2 * B.aimJitter;
        this.fire(sp, p, toFoe + jitter);
      }
    } else if (bonus) {
      tx = bonus.x;
      ty = bonus.y;
    } else if (sp.guard) {
      tx = own.x + (foe ? (foe.x - own.x) * 0.25 : 0);
      ty = own.y + (foe ? (foe.y - own.y) * 0.25 : 0);
      if (Math.hypot(c.x - own.x, c.y - own.y) < B.guardRadius * 0.6 && !foe) {
        p.power = 0;
        return;
      }
    } else {
      // наступ: до найближчого ворога, а як нікого - до ворожого замка
      tx = foe ? foe.x : foeCastle.x;
      ty = foe ? foe.y : foeCastle.y;
    }
    p.angle = Math.atan2(ty - c.y, tx - c.x);
    p.power = 1;
  }
}
