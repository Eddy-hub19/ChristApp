import { MessagesService, UNREAD_COUNT_CAP } from './messages.service';

const GLOBAL = '00000000-0000-0000-0000-000000000001';
const R1 = '11111111-1111-1111-1111-111111111111';
const R2 = '22222222-2222-2222-2222-222222222222';

/** Предел непрочитанного на комнату: флаги capped, суммы и совпадение с батч-подсчётом для пушей. */
describe('MessagesService unread cap', () => {
  const row = (roomId: string, unreadCount: number, at = '2026-12-22T10:00:00.000Z') => ({
    roomId,
    unreadCount,
    messageId: `m-${roomId}`,
    messageContent: 'hi',
    messageType: 'TEXT',
    messageCreatedAt: new Date(at),
    messageSenderId: 'other',
    messageSenderUsername: 'other',
    messageReadByCount: 0,
  });
  const build = (rows: unknown[]) => {
    const prisma = {
      roomMember: { findMany: jest.fn().mockResolvedValue([{ roomId: R1 }, { roomId: R2 }]) },
      room: {
        findMany: jest.fn().mockResolvedValue([
          { id: GLOBAL, title: 'global' },
          { id: R1, title: 'group-a' },
          { id: R2, title: 'group-b' },
        ]),
      },
      $queryRaw: jest.fn().mockResolvedValue(rows),
    };
    return new MessagesService(prisma as never);
  };

  it('значение ниже предела — точное и без capped; на пределе и выше — capped, итог = сумма', async () => {
    const service = build([
      row(GLOBAL, UNREAD_COUNT_CAP, '2026-12-22T12:00:00.000Z'),
      row(R1, UNREAD_COUNT_CAP - 1, '2026-12-22T11:00:00.000Z'),
      row(R2, 3),
    ]);
    const s = await service.getUnreadSummary('u1');
    const by = Object.fromEntries(s.rooms.map((r) => [r.roomId, r]));
    expect(by[GLOBAL]).toMatchObject({ unread: UNREAD_COUNT_CAP, capped: true });
    expect(by[R1]).toMatchObject({ unread: UNREAD_COUNT_CAP - 1, capped: false });
    expect(by[R2]).toMatchObject({ unread: 3, capped: false });
    expect(s.totalUnread).toBe(UNREAD_COUNT_CAP + (UNREAD_COUNT_CAP - 1) + 3);
    expect(s.totalCapped).toBe(true);
  });

  it('без комнат на пределе totalCapped = false, сумма точная', async () => {
    const s = await build([row(GLOBAL, 0), row(R1, 5), row(R2, 7)]).getUnreadSummary('u1');
    expect(s.totalUnread).toBe(12);
    expect(s.totalCapped).toBe(false);
  });

  it('лимит передаётся в SQL обоими путями (сводка и батч для пушей) — счётчики не расходятся', async () => {
    const summaryService = build([row(R1, 1)]);
    await summaryService.getUnreadSummary('u1');
    const prismaA = (summaryService as unknown as { prisma: { $queryRaw: jest.Mock } }).prisma;
    expect(prismaA.$queryRaw.mock.calls[0].slice(1)).toContain(UNREAD_COUNT_CAP);

    const batchService = build([{ userId: 'u1', unreadCount: 5 }]);
    await batchService.getUnreadTotalsForUsers(['u1']);
    const prismaB = (batchService as unknown as { prisma: { $queryRaw: jest.Mock } }).prisma;
    expect(prismaB.$queryRaw.mock.calls[0].slice(1)).toContain(UNREAD_COUNT_CAP);
  });
});
