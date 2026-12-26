/**
 * Учебная поляна «Главы 0»: настоящая игра на настоящем сервере, но в памяти - ни королевств в БД,
 * ни наград, ни рубинов. Настоящий прогресс кампании ею не затрагивается.
 */
import { KingdomManager, type KingdomDeps } from '../kingdom.manager';
import { MemStore } from '../kingdom.memstore';

/** Глава поляны: на ней уже доступны первый дом и склад, и ничего ещё не построено. */
export const TRAINING_CHAPTER = 2;
const MAX_ROOMS = 300;

export class TrainingGround {
  readonly store = new MemStore();
  readonly manager: KingdomManager;

  constructor(d: Pick<KingdomDeps, 'send' | 'nameOf' | 'log'>) {
    const nothing = () => Promise.resolve({ rubies: 0, balance: 0, duplicate: true });
    this.manager = new KingdomManager({
      ...d,
      store: this.store,
      reward: nothing,
      rewardKey: nothing,
      claimed: () => Promise.resolve([]),
      preview: () => true,
      sandbox: true,
    });
  }

  async enter(connKey: string, uid: string, name: string, skin: number) {
    let code = (await this.store.findForUser(uid))?.id;
    const fresh = !code;
    if (!code) {
      await this.trim();
      const made = await this.manager.enter(connKey, uid, name, skin, { action: 'create', mode: 'solo', name: '' });
      if (!made.ok) return made;
      code = (made.welcome as { code: string }).code;
      const state = this.manager.session(connKey)!.room.serialize();
      // сначала выходим: иначе replaceState велит клиенту перезайти и тот разорвёт соединение посреди входа
      this.manager.leave(connKey);
      await this.manager.replaceState(code, { ...state, chapter: TRAINING_CHAPTER, done: [1] });
    }
    const res = await this.manager.enter(connKey, uid, name, skin, { action: 'open', code });
    if (!res.ok) return res;
    return { ok: true as const, welcome: { ...res.welcome, training: true, trainingFresh: fresh } };
  }

  async drop(uid: string) {
    for (const row of await this.store.listForUser(uid)) await this.remove(row.id);
  }

  private async remove(id: string) {
    await this.manager.evict(id, 'left');
    await this.store.remove(id);
  }

  /** Брошенные поляны не копятся бесконечно: самые давние убираются. */
  private async trim() {
    const extra = this.store.rows.size - MAX_ROOMS + 1;
    if (extra <= 0) return;
    const old = [...this.store.rows.values()].sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0)).slice(0, extra);
    for (const row of old) await this.remove(row.id);
  }
}
