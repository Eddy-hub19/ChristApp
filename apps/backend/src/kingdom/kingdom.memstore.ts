import type { KingdomRow, KingdomStore, PendingAction } from './kingdom.store';

/** Хранилище в памяти: для тестов и нагрузочного скрипта (без БД). Повторяет семантику PrismaKingdomStore. */
export class MemStore implements KingdomStore {
  rows = new Map<string, KingdomRow>();
  saves = 0;
  fail = false;
  private tick = 0;

  private touch(r: KingdomRow) {
    r.updatedAt = ++this.tick;
  }
  async find(id: string) {
    const r = this.rows.get(id);
    return r ? structuredClone(r) : null;
  }
  async listForUser(u: string) {
    return [...this.rows.values()]
      .filter((x) => x.ownerId === u || x.guestId === u)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .map((r) => structuredClone(r));
  }
  async countForUser(u: string) {
    return [...this.rows.values()].filter((x) => x.ownerId === u || x.guestId === u).length;
  }
  async findForUser(u: string) {
    return (await this.listForUser(u))[0] ?? null;
  }
  async create(row: KingdomRow) {
    if (this.rows.has(row.id)) throw new Error('dup');
    const r = structuredClone(row);
    this.touch(r);
    this.rows.set(row.id, r);
    return structuredClone(r);
  }
  async save(id: string, state: KingdomRow['state'], chapter: number) {
    if (this.fail) throw new Error('db down');
    this.saves++;
    const r = this.rows.get(id);
    if (!r) return;
    r.state = structuredClone(state);
    r.chapter = chapter;
    this.touch(r);
  }
  async setGuest(id: string, g: string) {
    const r = this.rows.get(id);
    if (r && !r.guestId) r.guestId = g;
  }
  async rename(id: string, name: string) {
    const r = this.rows.get(id);
    if (r) r.name = name;
  }
  async setPending(id: string, action: PendingAction | null, by: string | null) {
    const r = this.rows.get(id);
    if (r) Object.assign(r, { pendingAction: action, pendingBy: by });
  }
  async remove(id: string) {
    this.rows.delete(id);
  }
  async reset(id: string, state: KingdomRow['state']) {
    const r = this.rows.get(id);
    if (r) Object.assign(r, { state: structuredClone(state), chapter: 1, pendingAction: null, pendingBy: null });
  }
  async leaveGuest(id: string) {
    const r = this.rows.get(id);
    if (r) Object.assign(r, { guestId: null, pendingAction: null, pendingBy: null });
  }
  async transferOwner(id: string, newOwnerId: string) {
    const r = this.rows.get(id);
    if (r) Object.assign(r, { ownerId: newOwnerId, guestId: null, pendingAction: null, pendingBy: null });
  }
}
