import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import type { PersistedRoom } from './kingdom.room';

export interface KingdomRow {
  id: string;
  ownerId: string;
  guestId: string | null;
  seed: number;
  chapter: number;
  state: PersistedRoom;
}

/** Сховище королівств. Інтерфейс окремо, щоб менеджер тестувався без БД. */
export interface KingdomStore {
  find(id: string): Promise<KingdomRow | null>;
  /** Останнє королівство гравця (власного або де він гість). */
  findForUser(userId: string): Promise<KingdomRow | null>;
  /** Власне королівство гравця (одне на власника). */
  findOwned(userId: string): Promise<KingdomRow | null>;
  create(row: KingdomRow): Promise<KingdomRow>;
  save(id: string, state: PersistedRoom, chapter: number): Promise<void>;
  setGuest(id: string, guestId: string): Promise<void>;
}

@Injectable()
export class PrismaKingdomStore implements KingdomStore {
  constructor(private readonly prisma: PrismaService) {}

  private toRow(r: { id: string; ownerId: string; guestId: string | null; seed: number; chapter: number; state: Prisma.JsonValue }): KingdomRow {
    return { ...r, state: r.state as unknown as PersistedRoom };
  }

  async find(id: string) {
    const r = await this.prisma.kingdomRoom.findUnique({ where: { id } });
    return r ? this.toRow(r) : null;
  }

  async findForUser(userId: string) {
    const r = await this.prisma.kingdomRoom.findFirst({
      where: { OR: [{ ownerId: userId }, { guestId: userId }] },
      orderBy: { updatedAt: 'desc' },
    });
    return r ? this.toRow(r) : null;
  }

  async findOwned(userId: string) {
    const r = await this.prisma.kingdomRoom.findUnique({ where: { ownerId: userId } });
    return r ? this.toRow(r) : null;
  }

  async create(row: KingdomRow) {
    const r = await this.prisma.kingdomRoom.create({
      data: { ...row, state: row.state as unknown as Prisma.InputJsonValue },
    });
    return this.toRow(r);
  }

  async save(id: string, state: PersistedRoom, chapter: number) {
    await this.prisma.kingdomRoom.update({
      where: { id },
      data: { state: state as unknown as Prisma.InputJsonValue, chapter },
    });
  }

  async setGuest(id: string, guestId: string) {
    await this.prisma.kingdomRoom.updateMany({ where: { id, guestId: null }, data: { guestId } });
  }
}
