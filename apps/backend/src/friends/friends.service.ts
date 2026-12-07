import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_USER_SELECT } from '../common/public-user';

/** Сколько друзей и исходящих заявок максимум на человека (защита от рассылки заявок всем подряд). */
export const MAX_FRIENDS = 300;
export const MAX_OUTGOING_REQUESTS = 50;
/** Сколько списков друзей держим в памяти (на человека ~ несколько десятков uuid). */
const CACHE_LIMIT = 10_000;

export type FriendRelation = 'none' | 'friends' | 'outgoing' | 'incoming';
type ChangeListener = (userIds: string[]) => void;

const FRIEND_SELECT = { ...PUBLIC_USER_SELECT, lastSeenAt: true } as const;

/**
 * Друзья. Сеть («в сети», «был в сети») и статус («смотрит кино», «играет») видят только друзья, друг подсвечивается на
 * карте «Отары». Поэтому множество друзей нужно горячим путям (рассылка присутствия, тик игры) синхронно: список друзей
 * человека лежит в памяти процесса (`peekFriendIds`), подгружается одним запросом при первом обращении и сбрасывается
 * при любом изменении дружбы. Один процесс - один кэш (как `presence`).
 */
@Injectable()
export class FriendsService {
  private readonly cache = new Map<string, Set<string>>();
  private readonly listeners = new Set<ChangeListener>();

  constructor(private readonly prisma: PrismaService) {}

  /** Подписка на изменения дружбы: слушатель получает id затронутых людей (после сброса кэша). */
  onChange(listener: ChangeListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Друзья из кэша без запроса в БД; undefined - ещё не загружены (вызовите `friendIds`). */
  peekFriendIds(userId: string): ReadonlySet<string> | undefined {
    return this.cache.get(userId);
  }

  /** Принятые друзья человека (кэшируется). */
  async friendIds(userId: string): Promise<ReadonlySet<string>> {
    const hit = this.cache.get(userId);
    if (hit) return hit;
    const rows = await this.prisma.friendship.findMany({
      where: {
        accepted: true,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });
    const ids = new Set<string>();
    for (const r of rows) ids.add(r.requesterId === userId ? r.addresseeId : r.requesterId);
    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(userId, ids);
    return ids;
  }

  async areFriends(a: string, b: string): Promise<boolean> {
    if (a === b) return false;
    return (await this.friendIds(a)).has(b);
  }

  async relation(me: string, other: string): Promise<FriendRelation> {
    if (me === other) return 'none';
    const row = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: me, addresseeId: other },
          { requesterId: other, addresseeId: me },
        ],
      },
      select: { requesterId: true, accepted: true },
    });
    if (!row) return 'none';
    if (row.accepted) return 'friends';
    return row.requesterId === me ? 'outgoing' : 'incoming';
  }

  /** Друзья + входящие и исходящие заявки одним ответом. */
  async list(me: string) {
    const rows = await this.prisma.friendship.findMany({
      where: { OR: [{ requesterId: me }, { addresseeId: me }] },
      orderBy: { createdAt: 'desc' },
      select: {
        requesterId: true,
        accepted: true,
        requester: { select: FRIEND_SELECT },
        addressee: { select: FRIEND_SELECT },
      },
    });
    const friends: (typeof rows)[number]['requester'][] = [];
    const incoming: typeof friends = [];
    const outgoing: typeof friends = [];
    for (const r of rows) {
      const mine = r.requesterId === me;
      const other = mine ? r.addressee : r.requester;
      if (r.accepted) {
        friends.push(other);
      } else if (mine) {
        outgoing.push(other);
      } else {
        incoming.push(other);
      }
    }
    // lastSeenAt нужен только для друзей: у заявок его нет
    const strip = (u: (typeof friends)[number]) => ({
      id: u.id,
      username: u.username,
      nickname: u.nickname,
      avatarUrl: u.avatarUrl,
      bubbleStyle: u.bubbleStyle,
    });
    return {
      friends: friends.map((f) => ({
        ...f,
        lastSeenAt: f.lastSeenAt?.toISOString() ?? null,
      })),
      incoming: incoming.map(strip),
      outgoing: outgoing.map(strip),
    };
  }

  /** Заявка в друзья; если человек уже подал встречную - сразу дружба. */
  async request(me: string, target: string): Promise<FriendRelation> {
    if (me === target) throw new BadRequestException('Нельзя добавить себя');
    const user = await this.prisma.user.findUnique({
      where: { id: target },
      select: { id: true, isActive: true },
    });
    if (!user?.isActive) throw new NotFoundException('Пользователь не найден');

    const current = await this.relation(me, target);
    if (current === 'friends' || current === 'outgoing') return current;
    if (current === 'incoming') return this.accept(me, target);

    const [friends, outgoing] = await Promise.all([
      this.friendIds(me),
      this.prisma.friendship.count({ where: { requesterId: me, accepted: false } }),
    ]);
    if (friends.size >= MAX_FRIENDS) throw new ConflictException('Слишком много друзей');
    if (outgoing >= MAX_OUTGOING_REQUESTS) throw new ConflictException('Слишком много заявок');

    // гонка двух одновременных заявок: unique-индекс не даст завести дубль в одну сторону
    await this.prisma.friendship
      .create({ data: { requesterId: me, addresseeId: target } })
      .catch((e: { code?: string }) => {
        if (e?.code !== 'P2002') throw e;
      });
    this.changed(me, target);
    return 'outgoing';
  }

  /** Принять входящую заявку от `requesterId`. */
  async accept(me: string, requesterId: string): Promise<FriendRelation> {
    const [mine, theirs] = await Promise.all([
      this.friendIds(me),
      this.friendIds(requesterId),
    ]);
    if (mine.has(requesterId)) return 'friends';
    if (mine.size >= MAX_FRIENDS || theirs.size >= MAX_FRIENDS) {
      throw new ConflictException('Слишком много друзей');
    }
    const res = await this.prisma.friendship.updateMany({
      where: { requesterId, addresseeId: me, accepted: false },
      data: { accepted: true, acceptedAt: new Date() },
    });
    if (res.count === 0) throw new NotFoundException('Заявка не найдена');
    this.changed(me, requesterId);
    return 'friends';
  }

  /** Отменить свою заявку, отклонить чужую или удалить из друзей - одно действие. */
  async remove(me: string, other: string): Promise<FriendRelation> {
    const res = await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: me, addresseeId: other },
          { requesterId: other, addresseeId: me },
        ],
      },
    });
    if (res.count > 0) this.changed(me, other);
    return 'none';
  }

  private changed(a: string, b: string) {
    this.cache.delete(a);
    this.cache.delete(b);
    for (const l of this.listeners) l([a, b]);
  }
}
