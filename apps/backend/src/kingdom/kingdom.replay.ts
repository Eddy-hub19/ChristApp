/**
 * Повторное прохождение пройденной главы: личная копия в памяти. Настоящее королевство не меняется, наград, рубинов и записей в БД нет.
 */
import { buildScenario } from './kingdom.scenario';
import { KingdomManager, type KingdomDeps } from './kingdom.manager';
import { MemStore } from './kingdom.memstore';

const MAX_ROOMS = 200;

export class ReplayGround {
  readonly store = new MemStore();
  readonly manager: KingdomManager;

  constructor(d: Pick<KingdomDeps, 'send' | 'nameOf' | 'log' | 'campaign'>) {
    const nothing = () => Promise.resolve({ rubies: 0, balance: 0, duplicate: true });
    this.manager = new KingdomManager({
      ...d,
      store: this.store,
      reward: nothing,
      rewardKey: nothing,
      claimed: () => Promise.resolve([]),
      sandbox: true,
    });
  }

  async enter(connKey: string, uid: string, name: string, skin: number, chapter: number) {
    await this.drop(uid);
    await this.trim();
    const made = await this.manager.enter(connKey, uid, name, skin, { action: 'create', mode: 'solo', name: '' });
    if (!made.ok) return made;
    const code = (made.welcome as { code: string }).code;
    const seed = this.manager.session(connKey)!.room.seed;
    // сначала выходим: иначе replaceState велит клиенту перезайти и тот разорвёт соединение посреди входа
    this.manager.leave(connKey);
    await this.manager.replaceState(code, buildScenario({ chapter, mode: 'solo', seed, players: [{ uid, name, skin }], registry: this.manager.campaign }));
    const res = await this.manager.enter(connKey, uid, name, skin, { action: 'open', code });
    if (!res.ok) return res;
    return { ok: true as const, welcome: { ...res.welcome, replay: chapter } };
  }

  async drop(uid: string) {
    for (const row of await this.store.listForUser(uid)) await this.remove(row.id);
  }

  private async remove(id: string) {
    await this.manager.evict(id, 'left');
    await this.store.remove(id);
  }

  private async trim() {
    const extra = this.store.rows.size - MAX_ROOMS + 1;
    if (extra <= 0) return;
    const old = [...this.store.rows.values()].sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0)).slice(0, extra);
    for (const row of old) await this.remove(row.id);
  }
}
