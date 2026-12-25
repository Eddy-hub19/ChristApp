import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { AdminAnnouncementsService, bethlehemActive } from 'src/admin/admin-announcements.service';
import { ITEM_KINDS, MAX_PER_USER, MIN_GAP, NOTE_MAX, canPlace, extentFor, type ItemKind } from './bethlehem.geometry';

export interface GiftRow {
  id: number;
  userId: string;
  slot: number;
  kind: string;
  x: number;
  y: number;
  note: string | null;
  hidden: boolean;
  createdAt: Date;
}
/** Компактный вид для клиента: [id, индекс вида, x, y]. */
export type GiftTuple = [number, number, number, number];
export type PlaceError = 'closed' | 'bad' | 'zone' | 'busy' | 'limit' | 'error';
/** Свой видимый дар: [id, записка]. */
export type MineTuple = [number, string | null];
export type PlaceResult = { ok: true; gift: GiftTuple; left: number } | { ok: false; error: PlaceError };

export const tupleOf = (g: Pick<GiftRow, 'id' | 'kind' | 'x' | 'y'>): GiftTuple => [g.id, ITEM_KINDS.indexOf(g.kind as ItemKind), Math.round(g.x * 10) / 10, Math.round(g.y * 10) / 10];

/** Заметка: без управляющих символов, обрезка по длине; пустая -> null. */
export function cleanNote(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
  return s || null;
}

/**
 * Дары сцены «Вифлеем». Лимит трёх даров на человека держит БД: уникальный (userId, slot) со slot 1..3 - параллельные запросы
 * с разных устройств упираются в уникальный индекс, четвёртый вставить невозможно. Видимые дары кэшируются в памяти (один процесс),
 * клиентам они уходят целиком при подключении и дальше только событиями.
 */
@Injectable()
export class BethlehemService {
  private readonly log = new Logger(BethlehemService.name);
  private gifts = new Map<number, GiftRow & { name: string }>();
  private loading: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: AdminAnnouncementsService,
  ) {}

  private ensure(): Promise<void> {
    this.loading ??= (async () => {
      const rows = await this.prisma.bethlehemGift.findMany({ include: { user: { select: { username: true, nickname: true } } }, orderBy: { id: 'asc' } });
      for (const r of rows) this.gifts.set(r.id, { ...r, name: r.user.nickname ?? r.user.username });
    })().catch((e) => {
      this.loading = null;
      throw e;
    });
    return this.loading;
  }

  async isOpen(now = Date.now()): Promise<boolean> {
    return bethlehemActive(await this.settings.bethlehemConfig(), now);
  }

  private visible() {
    return [...this.gifts.values()].filter((g) => !g.hidden);
  }

  async snapshot(userId: string) {
    await this.ensure();
    const vis = this.visible();
    return {
      open: await this.isOpen(),
      extent: extentFor(vis.length),
      gifts: vis.map(tupleOf),
      ...this.ownState(userId),
      stats: this.stats(),
    };
  }

  /** Свои дары и сколько ещё можно поставить (скрытый модератором не показывается, но слот занимает). */
  ownState(userId: string): { left: number; mine: MineTuple[] } {
    const own = [...this.gifts.values()].filter((g) => g.userId === userId);
    return { left: Math.max(0, MAX_PER_USER - own.length), mine: own.filter((g) => !g.hidden).map((g): MineTuple => [g.id, g.note]) };
  }

  /** Изменить записку своего дара. Чужой и скрытый модератором менять нельзя. */
  async editNote(userId: string, id: number, raw: unknown): Promise<boolean> {
    if (!(await this.isOpen())) return false;
    await this.ensure();
    const g = this.gifts.get(id);
    if (!g || g.userId !== userId || g.hidden) return false;
    const note = cleanNote(raw);
    const { count } = await this.prisma.bethlehemGift.updateMany({ where: { id, userId, hidden: false }, data: { note } });
    if (count) g.note = note;
    return count > 0;
  }

  /** Забрать свой дар: запись удаляется, слот освобождается. */
  async take(userId: string, id: number): Promise<boolean> {
    if (!(await this.isOpen())) return false;
    await this.ensure();
    const g = this.gifts.get(id);
    if (!g || g.userId !== userId || g.hidden) return false;
    const { count } = await this.prisma.bethlehemGift.deleteMany({ where: { id, userId, hidden: false } });
    if (count) this.gifts.delete(id);
    return count > 0;
  }

  stats() {
    const vis = this.visible();
    return { gifts: vis.length, users: new Set(vis.map((g) => g.userId)).size };
  }

  async place(userId: string, name: string, raw: { kind?: unknown; x?: unknown; y?: unknown; note?: unknown }): Promise<PlaceResult> {
    if (!(await this.isOpen())) return { ok: false, error: 'closed' };
    const kind = raw.kind;
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (typeof kind !== 'string' || !ITEM_KINDS.includes(kind as ItemKind) || !Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, error: 'bad' };
    await this.ensure();
    const extent = extentFor(this.visible().length);
    if (!canPlace(x, y, extent)) return { ok: false, error: 'zone' };
    if (this.visible().some((g) => Math.hypot(g.x - x, g.y - y) < MIN_GAP)) return { ok: false, error: 'busy' };
    const note = cleanNote(raw.note);
    for (let slot = 1; slot <= MAX_PER_USER; slot++) {
      try {
        const row = await this.prisma.bethlehemGift.create({ data: { userId, slot, kind, x, y, note } });
        this.gifts.set(row.id, { ...row, name });
        const mine = [...this.gifts.values()].filter((g) => g.userId === userId).length;
        return { ok: true, gift: tupleOf(row), left: Math.max(0, MAX_PER_USER - mine) };
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue; // слот занят (в том числе параллельным запросом)
        this.log.error(`place failed: ${(e as Error).message}`);
        return { ok: false, error: 'error' };
      }
    }
    return { ok: false, error: 'limit' };
  }

  async info(id: number): Promise<{ name: string; note: string | null } | null> {
    await this.ensure();
    const g = this.gifts.get(id);
    return g && !g.hidden ? { name: g.name, note: g.note } : null;
  }

  // ------------------------------------------------------------------ модерация

  async adminList(limit = 200) {
    await this.ensure();
    return [...this.gifts.values()]
      .sort((a, b) => b.id - a.id)
      .slice(0, Math.min(500, Math.max(1, limit)))
      .map((g) => ({ id: g.id, userId: g.userId, name: g.name, kind: g.kind, x: g.x, y: g.y, note: g.note, hidden: g.hidden, createdAt: g.createdAt.toISOString() }));
  }

  /** Скрыть/показать дар на сцене (слот пользователя остаётся занятым). */
  async setHidden(id: number, hidden: boolean): Promise<GiftTuple | null> {
    await this.ensure();
    const g = this.gifts.get(id);
    if (!g) return null;
    await this.prisma.bethlehemGift.update({ where: { id }, data: { hidden } });
    g.hidden = hidden;
    return tupleOf(g);
  }

  async clearNote(id: number): Promise<boolean> {
    await this.ensure();
    const g = this.gifts.get(id);
    if (!g) return false;
    await this.prisma.bethlehemGift.update({ where: { id }, data: { note: null } });
    g.note = null;
    return true;
  }

  /** Удалить дар совсем (слот освобождается). */
  async remove(id: number): Promise<boolean> {
    await this.ensure();
    if (!this.gifts.has(id)) return false;
    await this.prisma.bethlehemGift.delete({ where: { id } });
    this.gifts.delete(id);
    return true;
  }
}
