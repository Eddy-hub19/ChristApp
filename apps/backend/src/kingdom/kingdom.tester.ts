/**
 * Режим тестировщика: команды внутри тестовых королевств. Права проверяются по БД на КАЖДОЙ команде;
 * всё выполняется только над комнатами тестового менеджера, поэтому обычные королевства, баланс и покупки недостижимы.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NUM_SKINS } from 'src/flock/flock.config';
import { PrismaService } from 'src/prisma/prisma.service';
import { chapterDefOf, PRODUCTION_CAMPAIGN } from './kingdom.campaign';
import { CHAPTERS, INTERIORS, KINGDOM, SECRET, TERRITORIES } from './kingdom.config';
import type { KingdomManager } from './kingdom.manager';
import type { KingdomRoom, PersistedRoom } from './kingdom.room';
import { buildScenario, isScenarioEvent, scenarioLast, SCENARIO_EVENTS, type ScenarioEvent } from './kingdom.scenario';
import { DEFAULT_PRICES, KingdomEconomyService, Prices } from './economy/economy';
import { isOceanSkin, isVipSkin, SHOP } from './kingdom.shop';
import { storyOfChapter } from './kingdom.story';
import { Weather, type WeatherKind } from './kingdom.weather';

export interface TestPerks {
  skin: number;
  speed: number;
  body: number;
  wings: boolean;
  parrot: boolean;
  /** Тестовые рубины: существуют только здесь, на баланс аккаунта не попадают. */
  rubies: number;
  owned: string[];
}

export interface Scenario {
  chapter: number;
  event?: ScenarioEvent;
}

const int = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);

export const isTestSkin = (skin: number) => (Number.isInteger(skin) && skin >= 0 && skin < NUM_SKINS) || isVipSkin(skin) || isOceanSkin(skin) || skin === SECRET.skin;

/** Что можно «купить» в тестовом магазине и по какой настоящей цене. */
export function testPrice(item: string, prices: Prices = DEFAULT_PRICES): number | null {
  if (item === 'wings' || item === 'parrot') return prices.get(item);
  // скорость, телосложения и «Легенды океана»: ключи совпадают с ключами экономики
  return /^(speed|body|ocean):\d+$/.test(item) && prices.has(item) ? prices.get(item) : null;
}

@Injectable()
export class KingdomTesterService {
  /** `код:uid` -> параметры персонажа тестировщика (живут до перезапуска сервера). */
  private perks = new Map<string, TestPerks>();
  private god = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly economy?: KingdomEconomyService,
  ) {}

  async allowed(userId: string): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { kingdomTester: true } });
    return u?.kingdomTester === true;
  }

  perksOf(code: string, uid: string, skin = 0): TestPerks {
    const key = `${code}:${uid}`;
    let p = this.perks.get(key);
    if (!p) this.perks.set(key, (p = { skin, speed: 0, body: 0, wings: false, parrot: false, rubies: 0, owned: [] }));
    return p;
  }

  forget(code: string) {
    for (const k of [...this.perks.keys()]) if (k.startsWith(`${code}:`)) this.perks.delete(k);
    for (const k of [...this.god]) if (k.startsWith(`${code}:`)) this.god.delete(k);
  }

  /** Перенести параметры тестировщика в комнату (после входа и после замены состояния). */
  apply(manager: KingdomManager, connKey: string) {
    const s = manager.session(connKey);
    if (!s) return;
    const p = this.perksOf(s.code, s.uid, s.room.players[s.room.slotOf(s.uid)]?.skin ?? 0);
    manager.applyPerks(connKey, p.skin, { speedMul: SHOP.speedMul[p.speed] ?? 1, body: p.body, canUseWings: p.wings, parrotOwned: p.parrot });
    s.room.testGod(s.uid, this.god.has(`${s.code}:${s.uid}`));
  }

  /** Погоды нет в сохранении, поэтому сцена шторма включает её отдельно. */
  sceneWeather(room: KingdomRoom, sc: Scenario) {
    if (sc.event === 'storm') {
      room.testWeather(Weather.Storm);
      room.testOpenSea();
    }
  }

  private async load(manager: KingdomManager, code: string, sc: Scenario, room: KingdomRoom): Promise<boolean> {
    const s = await manager.snapshotOf(code);
    if (!s) return false;
    const state = buildScenario({
      chapter: sc.chapter,
      event: sc.event,
      mode: s.mode === 'solo' ? 'solo' : 'coop',
      seed: s.seed,
      players: s.players,
    });
    // смена сцены не обнуляет общее время тестового королевства
    state.tt = Math.round(room.totalMs);
    if (!(await manager.replaceState(code, state))) return false;
    this.sceneWeather(room, sc);
    await this.prisma.kingdomTestRoom.updateMany({ where: { id: code }, data: { scenario: { chapter: state.chapter, ...(sc.event ? { event: sc.event } : {}) } } });
    return true;
  }

  async scenarioOf(code: string): Promise<Scenario | null> {
    const r = await this.prisma.kingdomTestRoom.findUnique({ where: { id: code }, select: { scenario: true } });
    const s = r?.scenario as { chapter?: unknown; event?: unknown } | null | undefined;
    const chapter = int(s?.chapter, 1, scenarioLast());
    return chapter ? { chapter, event: isScenarioEvent(s?.event) ? s.event : undefined } : null;
  }

  /** Сведения для панели: задание, флаги, параметры, диагностика. */
  async info(manager: KingdomManager, connKey: string) {
    const s = manager.session(connKey);
    if (!s) return null;
    const { room, uid, code } = s;
    const p = room.players[room.slotOf(uid)];
    const row = await this.prisma.kingdomTestRoom.findUnique({ where: { id: code }, select: { checkpoint: true } });
    const zone = storyOfChapter(room.chapter)?.zone;
    return {
      story: room.testStory(),
      scenario: await this.scenarioOf(code),
      last: scenarioLast(),
      events: Object.entries(SCENARIO_EVENTS).map(([id, e]) => ({ id, chapter: e.chapter })),
      territories: TERRITORIES.filter((t) => t.chapter <= room.chapter).map((t) => t.id),
      zone: zone ?? null,
      points: zone === undefined ? [] : INTERIORS[zone].points.filter((pt) => room.zoneOpen(zone, pt.section)).map((pt) => pt.id),
      perks: this.perksOf(code, uid, p?.skin ?? 0),
      god: room.isGod(uid),
      checkpoint: !!row?.checkpoint,
      diag: { hz: s.hz, objects: room.testObjects(), x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), hour: Math.floor(room.hour()), players: room.onlineCount },
      walk: room.testWalk(),
    };
  }

  /** Одна команда панели. Возвращает `ok` и, при отказе, код причины. */
  async run(manager: KingdomManager, connKey: string, username: string, op: unknown, arg: unknown): Promise<{ ok: boolean; error?: string; info?: unknown }> {
    const s = manager.session(connKey);
    if (!s) return { ok: false, error: 'notfound' };
    if (!(await this.allowed(s.uid))) return { ok: false, error: 'forbidden' };
    if (op === 'info') return { ok: true, info: await this.info(manager, connKey) };
    const done = await this.exec(manager, connKey, s, username, op, arg);
    return done ? { ok: true } : { ok: false, error: 'locked' };
  }

  private async exec(
    manager: KingdomManager,
    connKey: string,
    s: { code: string; uid: string; room: KingdomRoom },
    username: string,
    op: unknown,
    arg: unknown,
  ): Promise<boolean> {
    const { room, uid, code } = s;
    const a = (arg && typeof arg === 'object' ? arg : {}) as Record<string, unknown>;
    // изменения, которых нет в снимках (часы, перенос, уровни): клиенты перезаходят за свежим состоянием
    const resync = async (ok: boolean) => ok && manager.replaceState(code, room.serialize());
    switch (op) {
      case 'scenario': {
        if (isScenarioEvent(a.event)) return this.load(manager, code, { chapter: SCENARIO_EVENTS[a.event].chapter, event: a.event }, room);
        const chapter = int(a.chapter, 1, scenarioLast());
        return !!chapter && this.load(manager, code, { chapter }, room);
      }
      case 'restart':
        return this.load(manager, code, (await this.scenarioOf(code)) ?? { chapter: Math.min(room.chapter, scenarioLast()) }, room);
      case 'step': {
        const chapter = int(Math.min(room.chapter, scenarioLast()) + (arg === -1 ? -1 : 1), 1, scenarioLast());
        return !!chapter && this.load(manager, code, { chapter }, room);
      }
      case 'territory': {
        const t = TERRITORIES.find((q) => q.id === arg && q.chapter <= room.chapter);
        // в главах сюжетной зоны сервер всё равно вернул бы игрока в неё
        if (!t || storyOfChapter(room.chapter)) return false;
        const cx = (t.rect.x0 + t.rect.x1) / 2;
        const cy = (t.rect.y0 + t.rect.y1) / 2;
        return resync(room.testTeleport(uid, cx, cy));
      }
      case 'point': {
        const zone = storyOfChapter(room.chapter)?.zone;
        const pt = zone === undefined ? undefined : INTERIORS[zone].points.find((q) => q.id === arg);
        return !!pt && resync(room.testTeleport(uid, pt.x, pt.y + 40) || room.testTeleport(uid, pt.x, pt.y));
      }
      case 'time':
        return typeof arg === 'number' && resync(room.testTime(arg));
      case 'weather': {
        const kind = int(arg, Weather.Clear, Weather.Storm);
        return kind !== null && room.testWeather(kind as WeatherKind);
      }
      case 'heal':
        return room.testHeal(uid);
      case 'god': {
        const key = `${code}:${uid}`;
        if (arg === true) this.god.add(key);
        else this.god.delete(key);
        room.testGod(uid, arg === true);
        return true;
      }
      case 'give':
        return typeof a.code === 'string' && typeof a.n === 'number' && room.testGive(a.code, a.n);
      case 'rubies': {
        const p = this.perksOf(code, uid);
        p.rubies = Math.max(0, Math.min(999_999, p.rubies + (int(arg, -100_000, 100_000) ?? 0)));
        return true;
      }
      case 'buy': {
        const item = typeof arg === 'string' ? arg : '';
        const price = testPrice(item, this.economy?.current);
        const p = this.perksOf(code, uid);
        if (price === null || p.owned.includes(item) || p.rubies < price) return false;
        p.rubies -= price;
        p.owned.push(item);
        const [kind, raw] = item.split(':');
        if (kind === 'wings') p.wings = true;
        else if (kind === 'parrot') p.parrot = true;
        else if (kind === 'speed') p.speed = Number(raw);
        else if (kind === 'body') p.body = Number(raw);
        else p.skin = Number(raw);
        this.apply(manager, connKey);
        return true;
      }
      case 'perks': {
        const p = this.perksOf(code, uid);
        if (typeof a.skin === 'number' && isTestSkin(a.skin)) p.skin = a.skin;
        p.speed = int(a.speed, 0, SHOP.speedMul.length - 1) ?? p.speed;
        p.body = int(a.body, 0, 2) ?? p.body;
        if (typeof a.wings === 'boolean') p.wings = a.wings;
        if (typeof a.parrot === 'boolean') p.parrot = a.parrot;
        this.apply(manager, connKey);
        return true;
      }
      case 'levels':
        return typeof arg === 'number' && resync(room.testLevels(arg));
      case 'normal': {
        // обычное прохождение: все преимущества тестировщика выключаются
        this.god.delete(`${code}:${uid}`);
        room.testGod(uid, false);
        const p = this.perksOf(code, uid);
        Object.assign(p, { speed: 0, body: 0, wings: false, parrot: false });
        this.apply(manager, connKey);
        return true;
      }
      case 'spawn':
        return (arg === 'wolves' || arg === 'alpha' || typeof arg === 'number') && room.testSpawn(uid, arg);
      case 'clear':
        return room.testClear();
      case 'dialog':
        return typeof arg === 'number' && room.testDialog(arg);
      case 'save':
        await this.prisma.kingdomTestRoom.updateMany({ where: { id: code }, data: { checkpoint: room.serialize() as unknown as Prisma.InputJsonValue } });
        return true;
      case 'rollback': {
        const r = await this.prisma.kingdomTestRoom.findUnique({ where: { id: code }, select: { checkpoint: true } });
        const state = r?.checkpoint as unknown as PersistedRoom | null | undefined;
        return !!state && manager.replaceState(code, state);
      }
      case 'result': {
        if (typeof a.ok !== 'boolean') return false;
        const sc = await this.scenarioOf(code);
        const data = {
          userId: uid,
          username: username.slice(0, 64),
          chapter: room.chapter,
          event: sc?.event ?? '',
          ok: a.ok,
          note: typeof a.note === 'string' ? a.note.trim().slice(0, 1000) : '',
        };
        // повторные нажатия той же кнопки не плодят одинаковые строки
        const repeat = await this.prisma.kingdomTestResult.findFirst({ where: { ...data, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } }, select: { id: true } });
        if (!repeat) await this.prisma.kingdomTestResult.create({ data });
        return true;
      }
      default:
        return false;
    }
  }

  /** Новое тестовое королевство сразу с нужной главой, сценарием или состоянием из баг-репорта. */
  async prepare(code: string, ownerId: string, name: string, sc: Scenario) {
    const row = await this.prisma.kingdomTestRoom.findUnique({ where: { id: code } });
    if (!row || row.ownerId !== ownerId) throw new BadRequestException('notfound');
    const state = buildScenario({
      chapter: sc.chapter,
      event: sc.event,
      mode: row.mode === 'solo' ? 'solo' : 'coop',
      seed: row.seed,
      players: [{ uid: ownerId, name, skin: this.perksOf(code, ownerId).skin }],
    });
    await this.prisma.kingdomTestRoom.update({
      where: { id: code },
      data: { state: state as unknown as Prisma.InputJsonValue, chapter: state.chapter, scenario: { chapter: state.chapter, ...(sc.event ? { event: sc.event } : {}) } },
    });
  }

  /** Контекст баг-репорта из тестового режима: по нему сценарий воспроизводится. */
  async bugContext(manager: KingdomManager, code: string, userId: string) {
    const state = await manager.snapshotOf(code);
    if (!state) return null;
    const def = chapterDefOf(PRODUCTION_CAMPAIGN, state.chapter);
    return {
      scenario: await this.scenarioOf(code),
      chapter: state.chapter,
      goals: def?.goals.map((g) => g.kind) ?? [],
      perks: this.perksOf(code, userId),
      god: this.god.has(`${code}:${userId}`),
      block: state.chapter <= CHAPTERS.length ? 1 : 1 + Math.ceil((state.chapter - CHAPTERS.length) / 10),
      tickHz: KINGDOM.tickHz,
      state,
    };
  }
}
