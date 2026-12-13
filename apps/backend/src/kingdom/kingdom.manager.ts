import { CHAPTERS, KINGDOM } from './kingdom.config';
import { KingdomRoom, type PersistedRoom } from './kingdom.room';
import type { KingdomRow, KingdomStore } from './kingdom.store';

export type EnterError = 'full' | 'busy' | 'notfound' | 'error';

export interface KingdomDeps {
  store: KingdomStore;
  send: (connKey: string, event: string, payload: unknown) => void;
  /** Атомарна разова нагорода за главу (див. FlockRubiesService.awardKingdomChapter). */
  reward: (userId: string, chapter: number, amount: number) => Promise<{ rubies: number; balance: number; duplicate: boolean }>;
  now?: () => number;
  rand?: () => number;
  log?: (msg: string) => void;
}

interface Live {
  id: string;
  room: KingdomRoom;
  /** userId -> ключ сокета (лише онлайн). */
  conns: Map<string, string>;
  savedAt: number;
  /** Коли обоє вийшли (мс), null - хтось онлайн. */
  emptyAt: number | null;
  lastTickAt: number;
  saving: Promise<void>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Кімнати «Королівства» в памʼяті: завантаження з БД при вході, один глобальний тік 10 Hz лише для кімнат з людьми,
 * автозбереження раз на 60 с (і негайно після побудови/глави/виходу останнього), вивантаження через unloadGraceMs після виходу обох.
 */
export class KingdomManager {
  private rooms = new Map<string, Live>();
  private byConn = new Map<string, { live: Live; uid: string }>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private houseTimer: ReturnType<typeof setInterval> | null = null;
  private rewardTried = new Set<string>();
  private readonly now: () => number;
  private readonly rand: () => number;

  constructor(private readonly d: KingdomDeps) {
    this.now = d.now ?? Date.now;
    this.rand = d.rand ?? Math.random;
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

  private log(m: string) {
    this.d.log?.(m);
  }

  private newCode(): string {
    let s = '';
    for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(this.rand() * CODE_ALPHABET.length)];
    return s;
  }

  /**
   * Вхід у королівство. `code` - зайти за кодом (запрошення); без коду: `mode` 'own' - своє (створити, якщо нема),
   * 'continue' - останнє, де гравець бував (власне чи чуже).
   */
  async enter(
    connKey: string,
    uid: string,
    name: string,
    skin: number,
    opts: { code?: string; mode?: 'own' | 'continue' },
  ): Promise<{ ok: true; welcome: object } | { ok: false; error: EnterError }> {
    try {
      let row: KingdomRow | null;
      if (opts.code) {
        row = await this.d.store.find(opts.code);
        if (!row) return { ok: false, error: 'notfound' };
        if (row.ownerId !== uid && row.guestId !== uid) {
          if (row.guestId) return { ok: false, error: 'full' };
        }
      } else if (opts.mode === 'continue') {
        row = await this.d.store.findForUser(uid);
        if (!row) return { ok: false, error: 'notfound' };
      } else {
        row = (await this.d.store.findOwned(uid)) ?? (await this.createOwned(uid));
      }
      let live = this.rooms.get(row.id);
      if (!live) {
        if (this.rooms.size >= KINGDOM.maxRooms) return { ok: false, error: 'busy' };
        // повторна перевірка після await: поки читали БД, інший вхід міг уже завантажити кімнату
        live = this.rooms.get(row.id) ?? this.load(row);
      }
      // гість: займаємо місце в БД до входу (вільне, інакше - повна)
      if (row.ownerId !== uid && row.guestId !== uid) {
        if (live.room.players.length >= 2 && live.room.slotOf(uid) < 0) return { ok: false, error: 'full' };
        await this.d.store.setGuest(row.id, uid);
        const fresh = await this.d.store.find(row.id);
        if (fresh && fresh.guestId !== uid) return { ok: false, error: 'full' };
      }
      const slot = live.room.addPlayer(uid, name, skin);
      if (slot < 0) return { ok: false, error: 'full' };
      // той самий гравець у другому вікні забирає місце
      const old = live.conns.get(uid);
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
      // повідомити партнера
      for (const [otherUid, key] of live.conns) {
        if (otherUid !== uid) this.d.send(key, 'pj', { i: slot, name, skin, online: true });
      }
      void this.retryRewards(live, uid);
      return { ok: true, welcome: { ...live.room.welcome(uid), code: live.id } };
    } catch (e) {
      this.log(`enter: ${String(e)}`);
      return { ok: false, error: 'error' };
    }
  }

  private async createOwned(uid: string): Promise<KingdomRow> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const seed = Math.floor(this.rand() * 0x7fffffff);
      const room = new KingdomRoom(seed, this.rand);
      try {
        return await this.d.store.create({
          id: this.newCode(),
          ownerId: uid,
          guestId: null,
          seed,
          chapter: 1,
          state: room.serialize(),
        });
      } catch (e) {
        // зіткнення коду - пробуємо інший; інша помилка (наприклад, гонка за власника) - перечитуємо
        const again = await this.d.store.findOwned(uid);
        if (again) return again;
        if (attempt === 5) throw e;
      }
    }
    throw new Error('kingdom create failed');
  }

  private load(row: KingdomRow): Live {
    const state: PersistedRoom = row.state && typeof row.state === 'object' && row.state.v === 1 ? row.state : (new KingdomRoom(row.seed).serialize());
    const live: Live = {
      id: row.id,
      room: KingdomRoom.restore({ ...state, seed: row.seed }, this.rand),
      conns: new Map(),
      savedAt: this.now(),
      emptyAt: null,
      lastTickAt: this.now(),
      saving: Promise.resolve(),
    };
    this.rooms.set(row.id, live);
    return live;
  }

  input(connKey: string, ang: unknown, pw: unknown) {
    const c = this.byConn.get(connKey);
    if (!c || typeof ang !== 'number' || typeof pw !== 'number') return;
    c.live.room.setInput(c.uid, ang, pw);
  }

  /** Змах мечем. */
  swing(connKey: string) {
    const c = this.byConn.get(connKey);
    if (c) c.live.room.swing(c.uid);
  }

  /** Гравець вийшов (хрестик або розрив): овечка стоїть, місце зберігається; обоє вийшли - симуляція зупиняється. */
  leave(connKey: string) {
    const c = this.byConn.get(connKey);
    if (!c) return;
    this.byConn.delete(connKey);
    const { live, uid } = c;
    if (live.conns.get(uid) !== connKey) return; // його вже витіснили
    live.conns.delete(uid);
    live.room.setOnline(uid, false);
    const slot = live.room.slotOf(uid);
    for (const key of live.conns.values()) this.d.send(key, 'pj', { i: slot, online: false });
    if (live.room.onlineCount === 0) {
      live.emptyAt = this.now();
      void this.saveLive(live);
    }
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
      for (const s of room.drainSignals()) {
        if (s.kind === 'built') void this.saveLive(live);
        else void this.rewardChapter(live, s.chapter);
      }
      const snap = room.snapshot();
      if (snap) for (const key of live.conns.values()) this.d.send(key, 's', snap);
    }
    if (!any && this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private async rewardChapter(live: Live, chapter: number) {
    void this.saveLive(live);
    const uids = live.room.rewardees[chapter] ?? [];
    await Promise.all(uids.map((u) => this.giveReward(live, u, chapter)));
  }

  private async giveReward(live: Live, uid: string, chapter: number) {
    const k = `${uid}:${chapter}`;
    if (this.rewardTried.has(k)) return;
    try {
      const def = CHAPTERS.find((c) => c.id === chapter);
      const res = await this.d.reward(uid, chapter, def?.rubies ?? 0);
      this.rewardTried.add(k);
      const key = live.conns.get(uid);
      if (res.rubies > 0 && key) this.d.send(key, 'r', { chapter, rubies: res.rubies, balance: res.balance });
    } catch (e) {
      this.log(`reward ${k}: ${String(e)}`);
    }
  }

  /** Нагорода, що не дійшла (збій БД в момент глави): при наступному вході повторюємо - ключ в БД не дасть видати двічі. */
  private async retryRewards(live: Live, uid: string) {
    for (const ch of live.room.done) {
      if ((live.room.rewardees[ch] ?? []).includes(uid)) await this.giveReward(live, uid, ch);
    }
  }

  /** Збереження в БД; послідовне, щоб не обганяти попереднє. Помилка повертає прапорці, щоб спробувати ще раз. */
  private saveLive(live: Live): Promise<void> {
    const room = live.room;
    if (!room.dirty && !room.posDirty) return live.saving;
    const wasDirty = room.dirty;
    const wasPos = room.posDirty;
    room.dirty = false;
    room.posDirty = false;
    const state = room.serialize();
    const chapter = room.chapter;
    live.saving = live.saving
      .then(() => this.d.store.save(live.id, state, chapter))
      .then(() => {
        live.savedAt = this.now();
      })
      .catch((e) => {
        room.dirty = room.dirty || wasDirty;
        room.posDirty = room.posDirty || wasPos;
        this.log(`save ${live.id}: ${String(e)}`);
      });
    return live.saving;
  }

  private async housekeeping() {
    const t = this.now();
    for (const live of [...this.rooms.values()]) {
      if (live.room.onlineCount > 0) {
        if (live.room.dirty && t - live.savedAt >= KINGDOM.autosaveMs) await this.saveLive(live);
        continue;
      }
      if (live.emptyAt !== null && t - live.emptyAt >= KINGDOM.unloadGraceMs) {
        await this.saveLive(live);
        // за час збереження хтось міг повернутись
        if (live.room.onlineCount === 0 && !live.room.dirty) this.rooms.delete(live.id);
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
