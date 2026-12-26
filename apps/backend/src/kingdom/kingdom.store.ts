import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import type { KingdomMode } from './kingdom.config';
import type { PersistedRoom } from './kingdom.room';

export type PendingAction = 'delete' | 'reset';

export interface KingdomRow {
  id: string;
  ownerId: string;
  guestId: string | null;
  seed: number;
  chapter: number;
  state: PersistedRoom;
  name: string;
  mode: KingdomMode;
  pendingAction: PendingAction | null;
  pendingBy: string | null;
  /** Когда менялось, мс (только при чтении из БД). */
  updatedAt?: number;
}

/** Сховище королівств. Інтерфейс окремо, щоб менеджер тестувався без БД. */
export interface KingdomStore {
  find(id: string): Promise<KingdomRow | null>;
  /** Усі королівства гравця (власні й де він гість), нові зміни першими. */
  listForUser(userId: string): Promise<KingdomRow[]>;
  countForUser(userId: string): Promise<number>;
  /** Останнє королівство гравця (для сумісності з `kk` без коду). */
  findForUser(userId: string): Promise<KingdomRow | null>;
  create(row: KingdomRow): Promise<KingdomRow>;
  save(id: string, state: PersistedRoom, chapter: number): Promise<void>;
  /** Займає вільне гостьове місце (атомарно: лише якщо guestId ще порожній). */
  setGuest(id: string, guestId: string): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  setPending(id: string, action: PendingAction | null, by: string | null): Promise<void>;
  remove(id: string): Promise<void>;
  /** Скидання прогресу: новий стан, глава 1, без запиту. */
  reset(id: string, state: PersistedRoom): Promise<void>;
  leaveGuest(id: string): Promise<void>;
  /** Гість стає власником, гостьове місце звільняється. */
  transferOwner(id: string, newOwnerId: string): Promise<void>;
}

type DbRow = {
  id: string;
  ownerId: string;
  guestId: string | null;
  seed: number;
  chapter: number;
  state: Prisma.JsonValue;
  name: string;
  mode: string;
  pendingAction: string | null;
  pendingBy: string | null;
  updatedAt: Date;
};

@Injectable()
export class PrismaKingdomStore implements KingdomStore {
  constructor(protected readonly prisma: PrismaService) {}

  /** Таблица королевств; тестовое хранилище подменяет её своей. */
  protected get db(): PrismaService['kingdomRoom'] {
    return this.prisma.kingdomRoom;
  }

  private toRow(r: DbRow): KingdomRow {
    return {
      id: r.id,
      ownerId: r.ownerId,
      guestId: r.guestId,
      seed: r.seed,
      chapter: r.chapter,
      state: r.state as unknown as PersistedRoom,
      name: r.name,
      mode: r.mode === 'solo' ? 'solo' : 'coop',
      pendingAction: r.pendingAction === 'delete' || r.pendingAction === 'reset' ? r.pendingAction : null,
      pendingBy: r.pendingBy,
      updatedAt: r.updatedAt.getTime(),
    };
  }

  async find(id: string) {
    const r = await this.db.findUnique({ where: { id } });
    return r ? this.toRow(r) : null;
  }

  async listForUser(userId: string) {
    const rows = await this.db.findMany({
      where: { OR: [{ ownerId: userId }, { guestId: userId }] },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((r) => this.toRow(r));
  }

  countForUser(userId: string) {
    return this.db.count({ where: { OR: [{ ownerId: userId }, { guestId: userId }] } });
  }

  async findForUser(userId: string) {
    const r = await this.db.findFirst({
      where: { OR: [{ ownerId: userId }, { guestId: userId }] },
      orderBy: { updatedAt: 'desc' },
    });
    return r ? this.toRow(r) : null;
  }

  async create(row: KingdomRow) {
    const r = await this.db.create({
      data: {
        id: row.id,
        ownerId: row.ownerId,
        guestId: row.guestId,
        seed: row.seed,
        chapter: row.chapter,
        state: row.state as unknown as Prisma.InputJsonValue,
        name: row.name,
        mode: row.mode,
      },
    });
    return this.toRow(r);
  }

  async save(id: string, state: PersistedRoom, chapter: number) {
    // updateMany: королівство могли видалити, поки йшло збереження - це не помилка
    await this.db.updateMany({ where: { id }, data: { state: state as unknown as Prisma.InputJsonValue, chapter } });
  }

  async saveFinale(tx: Prisma.TransactionClient, id: string, state: PersistedRoom, chapter: number) {
    const result = await tx.kingdomRoom.updateMany({
      where: { id, chapter: { lt: chapter } },
      data: { state: state as unknown as Prisma.InputJsonValue, chapter },
    });
    return result.count === 1;
  }

  async setGuest(id: string, guestId: string) {
    await this.db.updateMany({ where: { id, guestId: null }, data: { guestId } });
  }

  async rename(id: string, name: string) {
    await this.db.updateMany({ where: { id }, data: { name } });
  }

  async setPending(id: string, action: PendingAction | null, by: string | null) {
    await this.db.updateMany({ where: { id }, data: { pendingAction: action, pendingBy: by } });
  }

  async remove(id: string) {
    await this.db.deleteMany({ where: { id } });
  }

  async reset(id: string, state: PersistedRoom) {
    await this.db.updateMany({
      where: { id },
      data: { state: state as unknown as Prisma.InputJsonValue, chapter: 1, pendingAction: null, pendingBy: null },
    });
  }

  async leaveGuest(id: string) {
    await this.db.updateMany({ where: { id }, data: { guestId: null, pendingAction: null, pendingBy: null } });
  }

  async transferOwner(id: string, newOwnerId: string) {
    await this.db.updateMany({
      where: { id },
      data: { ownerId: newOwnerId, guestId: null, pendingAction: null, pendingBy: null },
    });
  }
}

/** Тестовые королевства живут в отдельной таблице: лобби, лимиты, магазин и награды обычной игры их не видят. */
@Injectable()
export class PrismaKingdomTestStore extends PrismaKingdomStore {
  protected get db(): PrismaService['kingdomRoom'] {
    return this.prisma.kingdomTestRoom as unknown as PrismaService['kingdomRoom'];
  }
}
