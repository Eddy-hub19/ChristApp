import { sharedActivity } from 'src/activity/shared-activity.registry';
import { KingdomDiagnostics } from './kingdom.diagnostics';
import { PRODUCTION_CAMPAIGN, chapterDefOf, endForSaved, publishedEnd, type CampaignRegistry } from './kingdom.campaign';
import { DEFAULT_PRICES } from './economy/economy';
import { SECRET_REWARD } from './economy/economy.defaults';
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, achievementKey, type AchievementId } from './kingdom.achievements';
import { previewAllowed, previewUsersFromEnv } from './kingdom.preview';
import { CHAPTERS, KINGDOM, SECRET, TEMPLE, type KingdomMode } from './kingdom.config';
import { carryPlay, chapterStatsOf, totalPlayOf, type ChapterStats } from './kingdom.playtime';
import { KingdomRoom, playInfoOf, playPartialOf, type PersistedRoom, type UseResult } from './kingdom.room';
import { sanitizeVoiceSignal, voiceIceServers } from './kingdom.voice';
import type { KingdomRow, KingdomStore, PendingAction } from './kingdom.store';
import { interiorAt } from './kingdom.interior';
import { territoryAt } from './kingdom.map';
import { mapSummary, type MapSummary } from './kingdom.summary';

/** `preview`: комната зашла в ещё не опубликованный сюжетный блок, а у кого-то из участников нет доступа к закрытому тестированию. */
export type EnterError = 'full' | 'busy' | 'notfound' | 'limit' | 'error' | 'preview';

/** Как войти: создать новое, открыть своё (участник), принять приглашение, последнее (совместимость). */
export type EnterOpts =
  | { action: 'create'; mode?: unknown; name?: unknown }
  | { action: 'open'; code: string }
  | { action: 'join'; code: string }
  | { action: 'latest' };

export type OpError = 'forbidden' | 'notfound';
export type OpResult = { ok: true; status: 'done' | 'pending' } | { ok: false; error: OpError };

export interface KingdomListItem {
  code: string;
  name: string;
  mode: KingdomMode;
  owner: boolean;
  chapter: number;
  /** Последняя доступная этому королевству глава (глава `end + 1` - пройдено). Растёт, когда выходит новый блок. */
  end: number;
  /** Последняя глава, которую показывает карта (все опубликованные). */
  top: number;
  partner: string | null;
  updatedAt: number;
  pending: null | { action: PendingAction; by: 'me' | 'partner' };
  /** Время игры/прохождения: ms (null - неизвестно), done - пройдено, partial - счёт с момента обновления. */
  play: { ms: number | null; done: boolean; partial: boolean };
  /** Статистика глав. */
  times: ChapterStats;
  /** Сводка для карты глав (из сохранения, без загрузки комнаты). Нет у королевств с повреждённым сохранением. */
  map?: MapSummary;
  /** Этап зимней ёлки королевства (для карты мира). */
  winterTree?: number;
}

/** Название: без управляющих символов, схлопнутые пробелы, не длиннее nameMax. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, KINGDOM.nameMax);
}

export interface KingdomDeps {
  store: KingdomStore;
  /** Флаг доступности глав из админ-панели; не задан - главы открыты. */
  chapterOpen?: (chapter: number, uid: string) => boolean;
  send: (connKey: string, event: string, payload: unknown) => void;
  /** Атомарна разова нагорода за главу (див. FlockRubiesService.awardKingdomChapter). */
  reward: (userId: string, chapter: number, amount: number) => Promise<{ rubies: number; balance: number; duplicate: boolean }>;
  /** Разовая нагорода за произвольный ключ (секретная ветка). */
  rewardKey?: (userId: string, key: string, amount: number) => Promise<{ rubies: number; balance: number; duplicate: boolean }>;
  /** Действующая награда за подглаву и за секретную ветку (админ меняет без перезапуска). По умолчанию - economy.defaults.ts. */
  rewardOf?: (chapter: number) => number | Promise<number>;
  secretReward?: () => Promise<number>;
  finale?: (id: string, state: PersistedRoom, chapter: number, uids: readonly string[], amount: number) =>
    Promise<{ userId: string; rubies: number; balance: number; duplicate: boolean }[]>;
  /** Главы, за которые пользователь уже получил награду (история наград не зависит от удаления королевств). */
  /** Записать на аккаунт, когда ковёр снова сможет взлететь. */
  carpetReady?: (userId: string, readyAt: number) => Promise<unknown>;
  /** Действующие возможности сезона; без них сезона нет. */
  seasonFlags?: () => number;
  claimed: (userId: string) => Promise<number[]>;
  /** Отображаемое имя пользователя (для списка королевств). */
  nameOf: (userId: string) => Promise<string | null>;
  /** Реестр блоков кампании; по умолчанию - боевой (в тестах подставляются фикстуры). */
  campaign?: CampaignRegistry;
  /** Закрытое тестирование блоков: разрешён ли аккаунт. По умолчанию - список `KINGDOM_PREVIEW_USERS`. */
  preview?: (userId: string) => boolean;
  /** Тестовые королевства: комнаты получают инструменты тестировщика, состояние можно заменять целиком. */
  sandbox?: boolean;
  now?: () => number;
  rand?: () => number;
  log?: (msg: string) => void;
}

interface Live {
  id: string;
  name: string;
  /** Закрыта (удаление/сброс): больше ничего не сохраняем, чтобы старое состояние не перезаписало новое. */
  closed: boolean;
  /** Награды, уже запрошенные в этой загруженной комнате (userId:глава); в БД дубль всё равно невозможен. */
  tried: Set<string>;
  room: KingdomRoom;
  /** userId -> ключ сокета (лише онлайн). */
  conns: Map<string, string>;
  savedAt: number;
  /** Коли обоє вийшли (мс), null - хтось онлайн. */
  emptyAt: number | null;
  lastTickAt: number;
  saving: Promise<void>;
  finaleSaved: boolean;
  /** Фактическая частота тиков за последнюю секунду (диагностика). */
  hz: number;
  hzAt: number;
  hzSteps: number;
}

/** Префикс ключа наблюдателя в `Live.conns`: настоящие userId (uuid) с ним не совпадают. */
const WATCH = '~w:';

/** Наблюдателю не отдаём переписку игроков: сообщения чата и набираемый черновик. */
function withoutChat<T extends { e?: unknown[][] }>(snap: T): T {
  if (!snap.e) return snap;
  return { ...snap, e: snap.e.filter((ev) => ev[0] !== 'Ty' && !(ev[0] === 'Ch' && typeof ev[2] === 'string')) };
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Кімнати «Королівства» в памʼяті: завантаження з БД при вході, один глобальний тік 10 Hz лише для кімнат з людьми,
 * автозбереження раз на 60 с (і негайно після побудови/глави/виходу останнього), вивантаження через unloadGraceMs після виходу обох.
 */
/** Покупки аккаунта, которые действуют в комнате. */
export interface Perks {
  speedMul: number;
  body: number;
  canUseWings?: boolean;
  parrotOwned?: boolean;
  funOwn?: number;
  wear?: number;
  premium?: boolean;
  carpetReadyAt?: number;
}

export class KingdomManager {
  private rooms = new Map<string, Live>();
  private byConn = new Map<string, { live: Live; uid: string }>();
  /** Администраторы-наблюдатели: ключ сокета -> комната. Не участники: ни слота, ни записи в БД, ни ввода. */
  private watchers = new Map<string, Live>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private houseTimer: ReturnType<typeof setInterval> | null = null;
  private readonly now: () => number;
  private readonly rand: () => number;

  constructor(private readonly d: KingdomDeps) {
    this.now = d.now ?? Date.now;
    this.rand = d.rand ?? Math.random;
    this.diag = new KingdomDiagnostics(this.now);
  }

  /** Наблюдение за сервером игры (для админ-панели). */
  readonly diag: KingdomDiagnostics;

  /** Комнаты в памяти сервера. */
  loadedRooms() {
    return [...this.rooms.values()].map((l) => ({ code: l.id, name: l.name, mode: l.room.mode, chapter: l.room.chapter, online: l.room.onlineCount, connections: [...l.conns.keys()].filter((u) => !u.startsWith(WATCH)).length, hz: l.room.onlineCount ? l.hz : 0, dirty: l.room.dirty, ...this.diag.room(l.id) }));
  }

  /** Скільки кімнат у памʼяті / скільки з них крутиться (для адмінки й замірів). */
  stats() {
    let active = 0;
    let players = 0;
    for (const l of this.rooms.values()) {
      const n = l.room.onlineCount;
      players += n;
      if (n > 0) active++;
    }
    return { rooms: this.rooms.size, active, players };
  }

  /** Кто сейчас играет (наблюдатели не считаются). */
  /** Кто сейчас играет в одном королевстве (для «Частых»). */
  sharedGroups(): { users: string[] }[] {
    const rooms = new Map<Live, string[]>();
    for (const { live, uid } of this.byConn.values()) rooms.set(live, [...(rooms.get(live) ?? []), uid]);
    return [...rooms.values()].map((users) => ({ users }));
  }

  playerIds(): string[] {
    return [...new Set([...this.byConn.values()].map((v) => v.uid))];
  }

  private readonly previewList = previewUsersFromEnv();

  /** Реестр кампании этого менеджера (с учётом конфига доступности). */
  get campaign(): CampaignRegistry {
    return this.d.campaign ?? PRODUCTION_CAMPAIGN;
  }

  private isPreviewUser(uid: string): boolean {
    return this.d.preview ? this.d.preview(uid) : this.previewList.has(uid);
  }

  /** Доступ комнаты к закрытому тестированию: все участники (владелец и гость) в списке. */
  private previewOf(members: readonly (string | null | undefined)[]): boolean {
    return previewAllowed(members, (u) => this.isPreviewUser(u));
  }

  private campaignOpts(members: readonly (string | null | undefined)[] = []) {
    return { registry: this.d.campaign ?? PRODUCTION_CAMPAIGN, now: this.now, preview: this.previewOf(members), sandbox: this.d.sandbox === true };
  }

  private log(m: string) {
    this.d.log?.(m);
  }

  private newCode(): string {
    let s = '';
    for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(this.rand() * CODE_ALPHABET.length)];
    return s;
  }

  /**
   * Вход в королевство: `create` - новое (лимит на пользователя), `open` - своё (владелец/гость), `join` - по приглашению
   * (только кооператив, свободное гостевое место), `latest` - последнее, где игрок бывал.
   */
  async enter(
    connKey: string,
    uid: string,
    name: string,
    skin: number,
    opts: EnterOpts,
    perks: Perks = { speedMul: 1, body: 0 },
  ): Promise<{ ok: true; welcome: object } | { ok: false; error: EnterError }> {
    try {
      // тот же сокет переходит в другое королевство: сначала выходим из прежнего
      if (this.byConn.has(connKey) || this.watchers.has(connKey)) this.leave(connKey);
      let row: KingdomRow | null = null;
      if (opts.action === 'create') {
        if ((await this.d.store.countForUser(uid)) >= KINGDOM.maxKingdomsPerUser) return { ok: false, error: 'limit' };
        row = await this.createNew(uid, opts.mode === 'solo' ? 'solo' : 'coop', cleanName(opts.name));
      } else if (opts.action === 'latest') {
        row = await this.d.store.findForUser(uid);
        if (!row) return { ok: false, error: 'notfound' };
      } else {
        row = await this.d.store.find(opts.code);
        if (!row) return { ok: false, error: 'notfound' };
        const member = row.ownerId === uid || row.guestId === uid;
        if (opts.action === 'open' && !member) return { ok: false, error: 'notfound' };
        if (opts.action === 'join' && !member) {
          if (row.mode === 'solo') return { ok: false, error: 'notfound' };
          if (row.guestId) return { ok: false, error: 'full' };
          if ((await this.d.store.countForUser(uid)) >= KINGDOM.maxKingdomsPerUser) return { ok: false, error: 'limit' };
        }
      }
      let live = this.rooms.get(row.id);
      if (!live) {
        if (this.rooms.size >= KINGDOM.maxRooms) return { ok: false, error: 'busy' };
        // повторная проверка после await: пока читали БД, другой вход мог уже загрузить комнату
        live = this.rooms.get(row.id) ?? this.load(row);
      }
      // закрытое тестирование: комната уже в неопубликованном блоке - входят только если разрешены все участники, включая входящего
      if (live.room.needsPreview() && !this.previewOf([row.ownerId, row.guestId, uid])) return { ok: false, error: 'preview' };
      // глава закрыта флагом: вход не пускаем, сохранение не трогаем
      if (this.d.chapterOpen && !this.d.chapterOpen(live.room.chapter, uid)) return { ok: false, error: 'preview' };
      // гость: занимаем место в БД до входа (свободное, иначе - полная)
      if (row.ownerId !== uid && row.guestId !== uid) {
        if (live.room.players.length >= 2 && live.room.slotOf(uid) < 0) return { ok: false, error: 'full' };
        await this.d.store.setGuest(row.id, uid);
        const fresh = await this.d.store.find(row.id);
        if (fresh && fresh.guestId !== uid) return { ok: false, error: 'full' };
        sharedActivity.invite(row.ownerId, uid);
      }
      const slot = live.room.addPlayer(uid, name, skin);
      if (slot < 0) return { ok: false, error: 'full' };
      live.room.setPerks(uid, skin, perks.speedMul, perks.body, perks.canUseWings === true, perks.parrotOwned === true);
      this.giveFun(live.room, uid, perks);
      // состав участников мог измениться (вошёл гость): доступ к закрытому блоку считаем заново
      const members = [row.ownerId, row.guestId ?? uid];
      if (live.room.setPreview(this.previewOf(members))) this.announceCampaign(live);
      // тот же игрок во втором окне забирает место
      const old = live.conns.get(uid);
      this.diag.entered(live.id, uid, !!old && old !== connKey);
      if (old && old !== connKey) {
        this.byConn.delete(old);
        this.d.send(old, 'e', { code: 'taken' });
      }
      live.conns.set(uid, connKey);
      this.byConn.set(connKey, { live, uid });
      live.room.setOnline(uid, true);
      live.emptyAt = null;
      live.lastTickAt = this.now();
      this.startTimers();
      // сообщить партнёру
      for (const [otherUid, key] of live.conns) {
        if (otherUid !== uid) this.d.send(key, 'pj', { i: slot, name, skin, online: true, body: perks.body, wear: perks.wear ?? 0 });
      }
      void this.retryRewards(live, uid);
      const claimed = await this.d.claimed(uid).catch(() => [] as number[]);
      return { ok: true, welcome: { ...live.room.welcome(uid), code: live.id, name: live.name, mode: live.room.mode, claimed, voice: live.room.mode === 'coop' ? { ice: voiceIceServers(uid) } : undefined } };
    } catch (e) {
      this.diag.enterError();
      this.log(`enter: ${String(e)}`);
      return { ok: false, error: 'error' };
    }
  }

  /**
   * Административное наблюдение. Отдельный вход, не связанный с обычным (`enter`): вызывается только после проверки билета наблюдателя.
   * Наблюдатель получает рассылку комнаты, но не участник: ни слота, ни записи в БД, ни ввода, ни места в счётчиках.
   * Комнату не будим - тик идёт только при настоящих игроках.
   */
  async observe(connKey: string, code: string): Promise<{ ok: true; welcome: object } | { ok: false; error: EnterError }> {
    try {
      this.leave(connKey);
      const row = await this.d.store.find(code);
      if (!row) return { ok: false, error: 'notfound' };
      let live = this.rooms.get(row.id);
      if (!live) {
        if (this.rooms.size >= KINGDOM.maxRooms) return { ok: false, error: 'busy' };
        live = this.load(row);
        // загрузка ради наблюдения ничего не должна записывать в БД
        live.room.dirty = false;
        live.room.posDirty = false;
        live.emptyAt = this.now();
      }
      live.conns.set(WATCH + connKey, connKey);
      this.watchers.set(connKey, live);
      this.startTimers();
      return { ok: true, welcome: { ...live.room.welcomeObserver(), code: live.id, name: live.name, mode: live.room.mode, claimed: [] as number[] } };
    } catch (e) {
      this.diag.enterError();
      this.log(`observe: ${String(e)}`);
      return { ok: false, error: 'error' };
    }
  }

  isObserving(connKey: string): boolean {
    return this.watchers.has(connKey);
  }

  private hasWatchers(live: Live): boolean {
    for (const uid of live.conns.keys()) if (uid.startsWith(WATCH)) return true;
    return false;
  }

  private dropWatcher(connKey: string) {
    const live = this.watchers.get(connKey);
    if (!live) return;
    this.watchers.delete(connKey);
    this.voiceRate.delete(connKey);
    live.conns.delete(WATCH + connKey);
    if (live.room.onlineCount === 0 && live.emptyAt === null) live.emptyAt = this.now();
  }

  /** Игрок сменил скин/купил улучшение: обновляем в комнате, партнёру шлём `pj`, себе - новую скорость `pk`. */
  applyPerks(connKey: string, skin: number, perks: Perks): boolean {
    const c = this.byConn.get(connKey);
    if (!c) return false;
    c.live.room.setPerks(c.uid, skin, perks.speedMul, perks.body, perks.canUseWings === true, perks.parrotOwned === true);
    this.giveFun(c.live.room, c.uid, perks);
    const slot = c.live.room.slotOf(c.uid);
    const p = c.live.room.players[slot];
    for (const [otherUid, key] of c.live.conns) {
      if (otherUid !== c.uid) this.d.send(key, 'pj', { i: slot, name: p.name, skin, online: true, body: perks.body, wear: perks.wear ?? 0 });
    }
    this.d.send(connKey, 'pk', { skin, body: perks.body, wear: perks.wear ?? 0, own: perks.funOwn ?? 0, premium: perks.premium === true, speed: KINGDOM.player.speed * perks.speedMul, wings: c.live.room.wingsOf(c.uid) });
    return true;
  }

  private async createNew(uid: string, mode: KingdomMode, name: string): Promise<KingdomRow> {
    for (let attempt = 0; ; attempt++) {
      const seed = Math.floor(this.rand() * 0x7fffffff);
      const room = new KingdomRoom(seed, this.rand, mode, this.campaignOpts([uid]));
      try {
        return await this.d.store.create({
          id: this.newCode(),
          ownerId: uid,
          guestId: null,
          seed,
          chapter: 1,
          state: room.serialize(),
          name,
          mode,
          pendingAction: null,
          pendingBy: null,
        });
      } catch (e) {
        // столкновение кода - пробуем другой
        if (attempt >= 5) throw e;
      }
    }
  }

  private load(row: KingdomRow): Live {
    const state: PersistedRoom =
      row.state && typeof row.state === 'object' && row.state.v === 1 ? row.state : new KingdomRoom(row.seed, this.rand, row.mode).serialize();
    const live: Live = {
      id: row.id,
      name: row.name,
      closed: false,
      tried: new Set(),
      // режим берём из строки (источник истины); в старых состояниях его нет - это кооператив
      room: KingdomRoom.restore({ ...state, seed: row.seed, mode: row.mode }, this.rand, this.campaignOpts([row.ownerId, row.guestId])),
      conns: new Map(),
      savedAt: this.now(),
      emptyAt: null,
      lastTickAt: this.now(),
      saving: Promise.resolve(),
      finaleSaved: row.chapter > TEMPLE.chapter,
      hz: 0,
      hzAt: this.now(),
      hzSteps: 0,
    };
    live.room.setSeason(this.d.seasonFlags?.() ?? 0);
    this.rooms.set(row.id, live);
    return live;
  }

  input(connKey: string, ang: unknown, pw: unknown) {
    const c = this.byConn.get(connKey);
    if (!c || typeof ang !== 'number' || typeof pw !== 'number') return;
    c.live.room.setInput(c.uid, ang, pw);
  }

  /** Достать/убрать меч. */
  equip(connKey: string, armed?: unknown) {
    const c = this.byConn.get(connKey);
    if (!c) return;
    if (Array.isArray(armed) && armed[0] === 'torch') {
      if (typeof armed[1] === 'boolean') c.live.room.setTorch(c.uid, armed[1]);
      return;
    }
    c.live.room.setArmed(c.uid, typeof armed === 'boolean' ? armed : undefined);
  }

  /** Змах мечем. */
  swing(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.swing(c.uid) : 'bad';
  }

  weapon(connKey: string, w: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.setWeapon(c.uid, w) : 'bad';
  }

  /** Надеть, снять, взлететь или сесть после серверной проверки доступа к крыльям. */
  wings(connKey: string, canUseWings: boolean, op: 'on' | 'off' | 'up' | 'down'): UseResult {
    const c = this.byConn.get(connKey);
    if (!c) return 'bad';
    c.live.room.setWingsAccess(c.uid, canUseWings);
    if (op === 'on' || op === 'off') return c.live.room.setWings(c.uid, op === 'on');
    return op === 'up' ? c.live.room.takeoff(c.uid) : c.live.room.land(c.uid);
  }

  private giveFun(room: KingdomRoom, uid: string, perks: Perks) {
    if (perks.funOwn !== undefined) room.setFun(uid, perks.funOwn, perks.wear ?? 0, perks.premium === true, perks.carpetReadyAt ?? 0);
  }

  /** Свежие Premium и перезарядка перед вызовом ковра. */
  refreshFun(connKey: string, perks: Perks) {
    const c = this.byConn.get(connKey);
    if (c) this.giveFun(c.live.room, c.uid, perks);
  }

  /** Танец или инструмент. */
  act(connKey: string, kind: unknown, tune: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.act(c.uid, kind, tune) : 'bad';
  }

  winter(connKey: string, op: unknown, arg: unknown) {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.winterAct(c.uid, op, arg) : 'bad';
  }

  applySeason() {
    const flags = this.d.seasonFlags?.() ?? 0;
    for (const live of this.rooms.values()) live.room.setSeason(flags);
  }

  carpet(connKey: string, op: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.carpetAct(c.uid, op) : 'bad';
  }

  /** Снять попугая или вернуть его. */
  setParrot(connKey: string, on: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.setParrot(c.uid, on) : 'bad';
  }

  guard(connKey: string, on: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.setGuard(c.uid, on) : 'bad';
  }

  autoGather(connKey: string, on: unknown) {
    const c = this.byConn.get(connKey);
    if (c) c.live.room.setAutoGather(c.uid, on);
  }

  gather(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.gatherNow(c.uid) : 'bad';
  }

  /** Взаємодія з будівлею: `[siteId, op, a?, b?]`. Повертає код результату (для `ue` клієнту) або 'bad', якщо з'єднання невідоме. */
  use(connKey: string, siteId: unknown, op: unknown, a?: unknown, b?: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.use(c.uid, siteId, op, a, b) : 'bad';
  }

  /** Лимит сигнальных сообщений голоса на соединение: окно 10 с. */
  private voiceRate = new Map<string, { at: number; n: number }>();

  /**
   * Голосовой чат: пересылает сигнал WebRTC партнёру той же комнаты. Сервер не смотрит в содержимое сверх проверки формы,
   * ничего не хранит и не пересылает никому, кроме второго участника этого же королевства.
   */
  voice(connKey: string, raw: unknown): boolean {
    const c = this.byConn.get(connKey);
    if (!c || c.live.closed || c.live.room.mode !== 'coop') return false;
    const sig = sanitizeVoiceSignal(raw);
    if (!sig) return false;
    const now = this.now();
    const rate = this.voiceRate.get(connKey);
    if (!rate || now - rate.at > 10_000) this.voiceRate.set(connKey, { at: now, n: 1 });
    else if (++rate.n > 120) return false;
    for (const [otherUid, key] of c.live.conns) {
      if (otherUid === c.uid || otherUid.startsWith(WATCH)) continue;
      this.d.send(key, 'vs', { f: c.live.room.slotOf(c.uid), d: sig });
      return true;
    }
    return false;
  }

  /** Костёр: `[op, id?, arg?]`. */
  camp(connKey: string, op: unknown, a?: unknown, b?: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.campOp(c.uid, op, a, b) : 'bad';
  }

  /** Выбросить из рюкзака. */
  drop(connKey: string, code: unknown, n?: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.drop(c.uid, code, n) : 'bad';
  }

  board(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.boardToggle(c.uid) : 'bad';
  }

  cart(connKey: string, action: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.cartAct(c.uid, action) : 'bad';
  }

  helper(connKey: string, order: unknown, amount: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.helperAct(c.uid, order, amount) : 'bad';
  }

  chest(connKey: string, action: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.chestAct(c.uid, action) : 'bad';
  }

  neckBell(connKey: string, op: unknown, on: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.neckBell(c.uid, op, on) : 'bad';
  }

  fish(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.fishAct(c.uid) : 'bad';
  }

  freeCells(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.freeCells(c.uid) : 'bad';
  }

  secretGate(connKey: string, op: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.secretAct(c.uid, op) : 'bad';
  }

  zone(connKey: string, op: unknown, arg: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.zoneAct(c.uid, op, arg) : 'bad';
  }

  /** Действие главы 10: сдать карту, изучить, выбрать порт и т. д. (см. Expedition.act). */
  expedition(connKey: string, op: unknown, arg: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.exAct(c.uid, op, arg) : 'bad';
  }

  ship(connKey: string, op: unknown, arg: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.shipCmd(c.uid, op, arg) : 'bad';
  }

  /** «Начать заново»: `ask c|b`, `yes`, `no`, `cancel`. */
  /** Статистика глав комнаты этого соединения (для карты глав, по запросу). */
  chapterStats(connKey: string): ChapterStats | null {
    return this.byConn.get(connKey)?.live.room.chapterStats() ?? null;
  }

  restart(connKey: string, op: unknown, scope: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.restartCmd(c.uid, op, scope) : 'bad';
  }

  hen(connKey: string, op: unknown, a: unknown, b: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.henAct(c.uid, op, a, b) : 'bad';
  }

  trade(connKey: string, op: unknown, id: unknown, qty: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.tradeAct(c.uid, op, id, qty) : 'bad';
  }

  ancient(connKey: string, op: unknown, a: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.ancientAct(c.uid, op, a) : 'bad';
  }

  ferry(connKey: string): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.ferry(c.uid) : 'bad';
  }

  shear(connKey: string, id: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.shear(c.uid, id) : 'bad';
  }

  chat(connKey: string, text: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.chat(c.uid, text) : 'bad';
  }

  /** Набор текста: `[mode, text?]`; только участникам королевства игрока (событие уходит снапшотом его комнаты). */
  typing(connKey: string, mode: unknown, text?: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.typing(c.uid, mode, text) : 'bad';
  }

  parrot(connKey: string, data: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.parrot(c.uid, data) : 'bad';
  }

  emote(connKey: string, id: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.emote(c.uid, id) : 'bad';
  }

  /** Игрок закрыл сюжетный диалог `id`: сервер запоминает, чтобы не показывать снова при переподключении. */
  dialogSeen(connKey: string, id: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.dialogSeen(c.uid, id) : 'bad';
  }

  /** Съесть плод из рюкзака. */
  eat(connKey: string, code: unknown): UseResult {
    const c = this.byConn.get(connKey);
    return c ? c.live.room.eat(c.uid, code) : 'bad';
  }

  /** Гравець вийшов (хрестик або розрив): овечка стоїть, місце зберігається; обоє вийшли - симуляція зупиняється. */
  leave(connKey: string) {
    if (this.watchers.has(connKey)) {
      this.dropWatcher(connKey);
      return;
    }
    const c = this.byConn.get(connKey);
    if (!c) return;
    this.byConn.delete(connKey);
    this.voiceRate.delete(connKey);
    const { live, uid } = c;
    if (live.conns.get(uid) !== connKey) return; // його вже витіснили
    live.conns.delete(uid);
    live.room.setOnline(uid, false);
    this.diag.left(live.id, uid);
    const slot = live.room.slotOf(uid);
    for (const key of live.conns.values()) this.d.send(key, 'pj', { i: slot, online: false });
    if (live.room.onlineCount === 0) {
      live.emptyAt = this.now();
      void this.saveLive(live);
    }
  }

  /**
   * Остановить живую комнату (удаление, сброс, выход участника): подключённым уходит `e {code:'closed', reason}`, комната выгружается.
   * deleted/reset: без сохранения (комната закрыта, ожидаем уже идущую запись). left: состояние сохраняется.
   * `onlyUid` - выгнать только его; комната остаётся, пока в ней есть другие.
   */
  async evict(id: string, reason: 'deleted' | 'reset' | 'left' | 'revoked', onlyUid?: string): Promise<void> {
    const live = this.rooms.get(id);
    if (!live) return;
    const targets = onlyUid ? [...live.conns].filter(([u]) => u === onlyUid) : [...live.conns];
    for (const [uid, key] of targets) {
      this.d.send(key, 'e', { code: 'closed', reason });
      if (uid.startsWith(WATCH)) {
        this.watchers.delete(key);
        live.conns.delete(uid);
        continue;
      }
      if (this.byConn.get(key)?.live === live) this.byConn.delete(key);
      live.conns.delete(uid);
      live.room.setOnline(uid, false);
    }
    if (onlyUid && [...live.conns.keys()].some((u) => !u.startsWith(WATCH))) return;
    if (reason === 'left' || reason === 'revoked') {
      await this.saveLive(live);
    } else {
      live.closed = true;
      await live.saving;
    }
    if (this.rooms.get(id) === live) this.rooms.delete(id);
  }

  /** Список королевств игрока из БД (в памяти не держим). */
  async list(userId: string): Promise<{ limit: number; rooms: KingdomListItem[]; season?: number }> {
    const rows = await this.d.store.listForUser(userId);
    const rooms = await Promise.all(
      rows.map(async (r): Promise<KingdomListItem> => {
        const pid = r.ownerId === userId ? r.guestId : r.ownerId;
        const live = this.rooms.get(r.id)?.room;
        const end = live ? live.campaignEnd : endForSaved(this.d.campaign ?? PRODUCTION_CAMPAIGN, r.chapter, this.now(), this.previewOf([r.ownerId, r.guestId]));
        return {
          code: r.id,
          name: r.name,
          mode: r.mode,
          owner: r.ownerId === userId,
          chapter: r.chapter,
          end,
          top: Math.max(end, publishedEnd(this.campaign, this.now(), this.previewOf([r.ownerId, r.guestId]))),
          partner: pid ? await this.d.nameOf(pid).catch(() => null) : null,
          updatedAt: r.updatedAt ?? 0,
          pending: r.pendingAction ? { action: r.pendingAction, by: r.pendingBy === userId ? 'me' : 'partner' } : null,
          play: live?.playInfo() ?? playInfoOf({ total: r.state ? totalPlayOf(r.state) : 0, done: r.chapter > end, partial: r.state ? playPartialOf(r.state, end) : false }),
          times: live?.chapterStats() ?? chapterStatsOf(r.state ?? {}),
          map: mapSummary(r.state, userId),
          winterTree: r.state?.winter?.tree?.stage,
        };
      }),
    );
    const season = this.d.seasonFlags?.() ?? 0;
    return { limit: KINGDOM.maxKingdomsPerUser, rooms, ...(season ? { season } : {}) };
  }

  /** Комната и игрок этого соединения (для инструментов тестировщика). */
  session(connKey: string): { code: string; uid: string; room: KingdomRoom; hz: number } | null {
    const c = this.byConn.get(connKey);
    return c && !c.live.closed ? { code: c.live.id, uid: c.uid, room: c.live.room, hz: c.live.hz } : null;
  }

  /** Сколько игроков сейчас в комнате (null - комната не загружена). */
  onlineIn(code: string): number | null {
    return this.rooms.get(code)?.room.onlineCount ?? null;
  }

  /** Живое состояние комнаты (или сохранённое, если она выгружена). */
  async snapshotOf(code: string): Promise<PersistedRoom | null> {
    const live = this.rooms.get(code);
    return live ? live.room.serialize() : ((await this.d.store.find(code))?.state ?? null);
  }

  /** Отозвать доступ: выгнать пользователя из всех загруженных комнат. */
  async kickUser(uid: string): Promise<void> {
    for (const live of [...this.rooms.values()]) if (live.conns.has(uid)) await this.evict(live.id, 'revoked', uid);
  }

  /** Только тестовые комнаты: заменить состояние целиком (запуск главы, сценария, контрольной точки); клиенты перезаходят. */
  async replaceState(code: string, state: PersistedRoom): Promise<boolean> {
    const live = this.rooms.get(code);
    if (!this.d.sandbox || !live || live.closed) return false;
    const members = [...new Set([...[...live.conns.keys()].filter((u) => !u.startsWith(WATCH)), ...state.players.map((p) => p.uid)])];
    const room = KingdomRoom.restore({ ...state, seed: live.room.seed, mode: live.room.mode }, this.rand, this.campaignOpts(members));
    room.setSeason(this.d.seasonFlags?.() ?? 0);
    for (const uid of live.conns.keys()) {
      const old = live.room.players[live.room.slotOf(uid)];
      if (!old || room.addPlayer(uid, old.name, old.skin) < 0) continue;
      room.setPerks(uid, old.skin, old.speedMul, old.body, old.canUseWings, old.parrot === true);
      room.setOnline(uid, true);
    }
    live.room = room;
    live.lastTickAt = this.now();
    room.dirty = true;
    await this.saveLive(live);
    for (const key of live.conns.values()) this.d.send(key, 'rs', {});
    return true;
  }

  private async memberRow(userId: string, code: string): Promise<{ row: KingdomRow } | { error: OpError }> {
    const row = await this.d.store.find(code);
    if (!row) return { error: 'notfound' };
    if (row.ownerId !== userId && row.guestId !== userId) return { error: 'forbidden' };
    return { row };
  }

  /** Контекст баг-репорта: берётся на сервере (живая комната или сохранение), а не от клиента. null - не участник. */
  async bugContext(userId: string, code: string) {
    const row = await this.d.store.find(code);
    if (!row || (row.ownerId !== userId && row.guestId !== userId)) return null;
    const live = this.rooms.get(code)?.room;
    let x = 0;
    let y = 0;
    if (live) {
      const p = live.players[live.slotOf(userId)];
      if (p) {
        x = p.x;
        y = p.y;
      }
    } else {
      const p = row.state?.players?.find((q) => q.uid === userId);
      if (p) {
        x = p.x;
        y = p.y;
      }
    }
    x = Math.round(x);
    y = Math.round(y);
    return {
      code: row.id,
      name: row.name,
      mode: row.mode,
      chapter: live ? live.chapter : row.chapter,
      territory: territoryAt(x, y),
      interior: interiorAt(x, y),
      x,
      y,
    };
  }

  async rename(userId: string, code: string, name: unknown): Promise<OpResult> {
    const r = await this.memberRow(userId, code);
    if ('error' in r) return { ok: false, error: r.error };
    const clean = cleanName(name);
    await this.d.store.rename(code, clean);
    const live = this.rooms.get(code);
    if (live) live.name = clean;
    return { ok: true, status: 'done' };
  }

  /**
   * Удаление/сброс. Соло и кооператив без партнёра - решает владелец; кооператив с партнёром - нужно согласие обоих:
   * первый запрос ставит `pending`, второй участник тем же действием подтверждает.
   */
  async requestRemove(userId: string, code: string, action: PendingAction, force = false): Promise<OpResult> {
    const r = await this.memberRow(userId, code);
    if ('error' in r) return { ok: false, error: r.error };
    const row = r.row;
    const owner = row.ownerId === userId;
    const alone = row.mode === 'solo' || !row.guestId;
    // админ удаляет сразу, без согласия партнёра
    if (force) {
      await this.perform(row, action);
      return { ok: true, status: 'done' };
    }
    if (alone) {
      if (!owner) return { ok: false, error: 'forbidden' };
      await this.perform(row, action);
      return { ok: true, status: 'done' };
    }
    if (row.pendingAction === action && row.pendingBy && row.pendingBy !== userId) {
      await this.perform(row, action);
      return { ok: true, status: 'done' };
    }
    if (row.pendingAction === action && row.pendingBy === userId) return { ok: true, status: 'pending' };
    await this.d.store.setPending(code, action, userId);
    return { ok: true, status: 'pending' };
  }

  private async perform(row: KingdomRow, action: PendingAction) {
    if (action === 'delete') {
      await this.evict(row.id, 'deleted');
      await this.d.store.remove(row.id);
    } else {
      // время живой комнаты берём до выгрузки: сброс её не сохраняет
      const old = await this.snapshotOf(row.id);
      await this.evict(row.id, 'reset');
      const fresh = new KingdomRoom(row.seed, this.rand, row.mode).serialize();
      await this.d.store.reset(row.id, old ? carryPlay(old, fresh) : fresh);
    }
  }

  async cancelPending(userId: string, code: string): Promise<OpResult> {
    const r = await this.memberRow(userId, code);
    if ('error' in r) return { ok: false, error: r.error };
    await this.d.store.setPending(code, null, null);
    return { ok: true, status: 'done' };
  }

  /** Покинуть кооперативное королевство, не уничтожая прогресс партнёра (владелец передаёт владение гостю). */
  async leaveKingdom(userId: string, code: string): Promise<OpResult> {
    const r = await this.memberRow(userId, code);
    if ('error' in r) return { ok: false, error: r.error };
    const row = r.row;
    const owner = row.ownerId === userId;
    if (row.mode === 'solo' || (owner && !row.guestId)) return { ok: false, error: 'forbidden' };
    const live = this.rooms.get(code);
    if (live) {
      // слоты пересобираем чисто: игрока убираем, состояние сохраняем, комнату выгружаем (партнёр заходит заново)
      live.room.setOnline(userId, false);
      live.room.removePlayer(userId);
      await this.evict(code, 'left');
    } else {
      const st = row.state;
      if (st && typeof st === 'object' && Array.isArray(st.players)) {
        await this.d.store.save(code, { ...st, players: st.players.filter((p) => p.uid !== userId) }, row.chapter);
      }
    }
    if (owner) await this.d.store.transferOwner(code, row.guestId!);
    else await this.d.store.leaveGuest(code);
    return { ok: true, status: 'done' };
  }

  private startTimers() {
    if (!this.tickTimer) {
      this.tickTimer = setInterval(() => this.loop(), 1000 / KINGDOM.tickHz);
      this.tickTimer.unref?.();
    }
    if (!this.houseTimer) {
      this.houseTimer = setInterval(() => void this.housekeeping(), 5000);
      this.houseTimer.unref?.();
    }
  }

  /** Глобальний тік: лише кімнати з людьми. До 3 кроків наздоганяння, далі втрачаємо час (краще лагнути, ніж забити CPU). */
  private loop() {
    const started = performance.now();
    const t = this.now();
    const dtMs = 1000 / KINGDOM.tickHz;
    let any = false;
    for (const live of this.rooms.values()) {
      const room = live.room;
      if (room.onlineCount === 0) continue;
      any = true;
      let steps = Math.floor((t - live.lastTickAt) / dtMs);
      if (steps <= 0) continue;
      live.lastTickAt += steps * dtMs;
      if (steps > 3) {
        live.lastTickAt = t;
        steps = 3;
      }
      for (let i = 0; i < steps; i++) room.step(dtMs);
      live.hzSteps += steps;
      if (t - live.hzAt >= 1000) {
        live.hz = Math.round((live.hzSteps * 10000) / (t - live.hzAt)) / 10;
        live.hzAt = t;
        live.hzSteps = 0;
      }
      for (const s of room.drainSignals()) {
        if (s.kind === 'carpet') void this.d.carpetReady?.(s.uid, s.readyAt)?.catch((e) => this.log(`carpet: ${String(e)}`));
        else if (s.kind === 'built') void this.saveLive(live);
        else if (s.kind === 'secret') void this.rewardSecret(live);
        else if (s.kind === 'ach') {
          void this.saveLive(live);
          for (const uid of live.room.achieved[s.id] ?? []) void this.giveAchievement(live, uid, s.id);
        }
        else if (s.kind === 'restart') {
          // сюжет вернулся к началу главы: сохраняем и просим клиентов перезайти за свежим состоянием
          void this.saveLive(live);
          for (const key of live.conns.values()) this.d.send(key, 'rs', {});
        }
        else {
          void this.rewardChapter(live, s.chapter);
          this.announceCampaign(live);
        }
      }
      // состояние экспедиции изменилось: короткое сообщение обоим (полное, оно маленькое)
      if (room.takeExDirty()) for (const key of live.conns.values()) this.d.send(key, 'ex', room.exView());
      const cafe = room.takeCafe();
      if (cafe) for (const key of live.conns.values()) this.d.send(key, 'cf', cafe);
      const snap = room.snapshot();
      if (snap) {
        this.diag.snapshot(live.id, snap);
        const observed = this.hasWatchers(live) ? withoutChat(snap) : snap;
        for (const [uid, key] of live.conns) this.d.send(key, 's', uid.startsWith(WATCH) ? observed : snap);
      }
    }
    if (any) this.diag.tick(performance.now() - started);
    if (!any && this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  /**
   * Состав кампании изменился (открылся блок): сообщение `cmp` всем онлайн. Уведомление (`notice`) клиент показывает один раз и
   * подтверждает (`cba`); пока не подтверждено, оно приходит и в welcome при перезаходе.
   */
  private announceCampaign(live: Live) {
    for (const [uid, key] of live.conns) this.d.send(key, 'cmp', live.room.campaignInfo(uid.startsWith(WATCH) ? undefined : uid));
  }

  /** Игрок увидел «новое приключение»: запоминаем за этим игроком (партнёру покажем его собственное), ни при перезаходе, ни после перезапуска сервера не повторяем. */
  campaignSeen(connKey: string, id: unknown): boolean {
    const c = this.byConn.get(connKey);
    if (!c || typeof id !== 'number' || !Number.isInteger(id)) return false;
    if (!c.live.room.ackCampaign(c.uid, id)) return false;
    void this.saveLive(c.live);
    return true;
  }

  /** Секретная ветка: сохранить и, если сундук вскрыт, выдать рубины участникам (ключ в БД не даст выдать дважды). */
  private async rewardSecret(live: Live, only?: string) {
    const s = live.room.secret;
    if (!only) void this.saveLive(live);
    if (!s.c || !this.d.rewardKey) return;
    for (const uid of s.who) {
      if (only && uid !== only) continue;
      const k = `${uid}:secret`;
      if (live.tried.has(k)) continue;
      try {
        const amount = this.d.secretReward ? await this.d.secretReward() : SECRET_REWARD;
        const res = await this.d.rewardKey(uid, SECRET.rewardKey, amount);
        live.tried.add(k);
        const key = live.conns.get(uid);
        if (key && res.rubies > 0) this.d.send(key, 'r', { chapter: 0, rubies: res.rubies, balance: res.balance, secret: 1 });
      } catch (e) {
        this.log(`secret reward ${k}: ${String(e)}`);
      }
    }
  }

  /** Рубины и карточка достижения; ключ в БД не даст выдать дважды. */
  private async giveAchievement(live: Live, uid: string, id: AchievementId) {
    const k = `${uid}:${id}`;
    if (!this.d.rewardKey || live.tried.has(k)) return;
    try {
      const res = await this.d.rewardKey(uid, achievementKey(id), ACHIEVEMENTS[id]);
      live.tried.add(k);
      const key = live.conns.get(uid);
      if (key && res.rubies > 0) this.d.send(key, 'ach', { id, rubies: res.rubies, balance: res.balance });
    } catch (e) {
      this.log(`achievement ${k}: ${String(e)}`);
    }
  }

  private rewardOf(chapter: number): number | Promise<number> {
    if (!chapterDefOf(this.d.campaign ?? PRODUCTION_CAMPAIGN, chapter)) return 0;
    return this.d.rewardOf ? this.d.rewardOf(chapter) : DEFAULT_PRICES.get(`reward:${chapter}`);
  }

  private async rewardChapter(live: Live, chapter: number) {
    if (chapter === TEMPLE.chapter && this.d.finale) {
      await this.saveLive(live);
      return;
    }
    void this.saveLive(live);
    const uids = live.room.rewardees[chapter] ?? [];
    await Promise.all(uids.map((u) => this.giveReward(live, u, chapter)));
  }

  /**
   * Награда за главу: в БД ключ (пользователь, глава) уникален глобально, поэтому пересоздание/сброс королевства не даёт рубины повторно.
   * `notify` - всегда сообщать клиенту (rubies = 0 при повторе), иначе только когда реально начислено.
   */
  private async giveReward(live: Live, uid: string, chapter: number, notify = true) {
    const k = `${uid}:${chapter}`;
    if (live.tried.has(k) || live.room.noBackpay.has(chapter)) return;
    try {
      const value = this.rewardOf(chapter);
      // без лишнего тика, когда значение уже под рукой
      const amount = typeof value === 'number' ? value : await value;
      // подглава без денежной награды: ничего не начисляем и не сообщаем (иначе клиент покажет «уже получено»)
      if (!amount) return;
      const res = await this.d.reward(uid, chapter, amount);
      live.tried.add(k);
      const key = live.conns.get(uid);
      if (key && (notify || res.rubies > 0)) this.d.send(key, 'r', { chapter, rubies: res.rubies, balance: res.balance });
    } catch (e) {
      this.log(`reward ${k}: ${String(e)}`);
    }
  }

  /** Нагорода, що не дійшла (збій БД в момент глави): при наступному вході повторюємо - ключ в БД не дасть видати двічі. */
  private async retryRewards(live: Live, uid: string) {
    await this.rewardSecret(live, uid);
    for (const id of ACHIEVEMENT_IDS) if (live.room.achieved[id]?.includes(uid)) await this.giveAchievement(live, uid, id);
    for (const ch of live.room.done) {
      if (ch === TEMPLE.chapter && this.d.finale) {
        if (!live.finaleSaved) await this.saveLive(live);
        continue;
      }
      if ((live.room.rewardees[ch] ?? []).includes(uid)) await this.giveReward(live, uid, ch, false);
    }
  }

  /** Збереження в БД; послідовне, щоб не обганяти попереднє. Помилка повертає прапорці, щоб спробувати ще раз. */
  private saveLive(live: Live): Promise<void> {
    const room = live.room;
    if (live.closed || (!room.dirty && !room.posDirty)) return live.saving;
    const wasDirty = room.dirty;
    const wasPos = room.posDirty;
    room.dirty = false;
    room.posDirty = false;
    const state = room.serialize();
    // не room.chapter: у сохранения из скрытой конфигом главы номер в состоянии настоящий
    const chapter = state.chapter;
    live.saving = live.saving
      .then(async () => {
        const final = CHAPTERS[TEMPLE.chapter - 1];
        if (this.d.finale && chapter > final.id && !live.finaleSaved) {
          const grants = await this.d.finale(live.id, state, chapter, state.rewardees?.[final.id] ?? [], await this.rewardOf(final.id));
          live.finaleSaved = true;
          for (const { userId, rubies, balance } of grants) {
            const key = live.conns.get(userId);
            if (key) this.d.send(key, 'r', { chapter: final.id, rubies, balance });
          }
        } else await this.d.store.save(live.id, state, chapter);
      })
      .then(() => {
        live.savedAt = this.now();
        this.diag.saved(live.id);
      })
      .catch((e) => {
        this.diag.saveFailed(live.id);
        room.dirty = room.dirty || wasDirty;
        room.posDirty = room.posDirty || wasPos;
        this.log(`save ${live.id}: ${String(e)}`);
      });
    return live.saving;
  }

  private async housekeeping() {
    const t = this.now();
    // сезон по расписанию: начинается и заканчивается без действий администратора
    this.applySeason();
    for (const live of [...this.rooms.values()]) {
      if (live.room.onlineCount > 0) {
        // вышло обновление (дата публикации или контент): блок открывается без перезапуска комнаты
        if (live.room.refreshCampaign()) this.announceCampaign(live);
        if (live.room.dirty && (t - live.savedAt >= KINGDOM.autosaveMs || (this.d.finale && live.room.chapter > TEMPLE.chapter && !live.finaleSaved))) await this.saveLive(live);
        continue;
      }
      if (live.emptyAt !== null && t - live.emptyAt >= KINGDOM.unloadGraceMs) {
        await this.saveLive(live);
        // за час збереження хтось міг повернутись; пока за комнатой наблюдают, держим её в памяти
        if (live.room.onlineCount === 0 && !live.room.dirty && !this.hasWatchers(live)) this.rooms.delete(live.id);
      }
    }
    if (this.rooms.size === 0 && this.houseTimer) {
      clearInterval(this.houseTimer);
      this.houseTimer = null;
    }
  }

  /** Зупинка сервера: зберегти все. */
  async dispose() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.houseTimer) clearInterval(this.houseTimer);
    this.tickTimer = this.houseTimer = null;
    await Promise.all([...this.rooms.values()].map((l) => this.saveLive(l)));
    this.rooms.clear();
    this.byConn.clear();
  }

  /** Тест/адмінка: примусовий прохід збереження й вивантаження. */
  runHousekeeping() {
    return this.housekeeping();
  }
}
