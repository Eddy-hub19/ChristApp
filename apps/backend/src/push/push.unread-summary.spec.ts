import type { ConfigService } from '@nestjs/config';
import { PushService } from './push.service';

jest.mock('web-push', () => ({ setVapidDetails: jest.fn(), sendNotification: jest.fn() }));

/** getUnreadSummaryWithBadge: один подсчёт чата на сводку и бейдж, версии строго растут. */
describe('PushService.getUnreadSummaryWithBadge', () => {
  const config = { get: () => undefined } as unknown as ConfigService;
  const summaryOf = (total: number) => ({ totalUnread: total, rooms: [] });
  const build = (opts: {
    getUnreadSummary: jest.Mock;
    watchRows?: Array<{ userId: string; unreadCount: number }> | Error;
  }) => {
    const prisma = {
      $queryRaw: jest.fn().mockImplementation(() =>
        opts.watchRows instanceof Error
          ? Promise.reject(opts.watchRows)
          : Promise.resolve(opts.watchRows ?? []),
      ),
    };
    const messages = { getUnreadSummary: opts.getUnreadSummary, getUnreadTotalsForUsers: jest.fn() };
    const service = new PushService(prisma as never, config, messages as never);
    return { service, messages, prisma };
  };

  it('бейдж = непрочитанное чата из сводки + Киношка; getUnreadTotalsForUsers не вызывается', async () => {
    const { service, messages } = build({
      getUnreadSummary: jest.fn().mockResolvedValue(summaryOf(7)),
      watchRows: [{ userId: 'bob', unreadCount: 2 }],
    });
    const { summary, badge } = await service.getUnreadSummaryWithBadge('bob');
    expect(summary.totalUnread).toBe(7);
    expect(badge?.unreadCount).toBe(9);
    expect(messages.getUnreadSummary).toHaveBeenCalledTimes(1);
    expect(messages.getUnreadTotalsForUsers).not.toHaveBeenCalled();
  });

  it('сбой подсчёта Киношки не обнуляет бейдж чата', async () => {
    const { service } = build({
      getUnreadSummary: jest.fn().mockResolvedValue(summaryOf(4)),
      watchRows: new Error('watch down'),
    });
    const { badge } = await service.getUnreadSummaryWithBadge('bob');
    expect(badge?.unreadCount).toBe(4);
  });

  it('сбой сводки пробрасывается (как и раньше), а очередь версий не ломается', async () => {
    const getUnreadSummary = jest
      .fn()
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValue(summaryOf(1));
    const { service } = build({ getUnreadSummary });
    await expect(service.getUnreadSummaryWithBadge('bob')).rejects.toThrow('db down');
    const next = await service.getUnreadSummaryWithBadge('bob');
    expect(next.badge?.unreadCount).toBe(1);
  });

  it('параллельные вызовы и getBadgeSnapshot: версии уникальны и идут в порядке запуска', async () => {
    const { service, messages } = build({
      getUnreadSummary: jest.fn().mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 5));
        return summaryOf(3);
      }),
    });
    messages.getUnreadTotalsForUsers.mockResolvedValue(new Map([['bob', 3]]));
    const results = await Promise.all([
      service.getUnreadSummaryWithBadge('bob'),
      service.getBadgeSnapshot('bob'),
      service.getUnreadSummaryWithBadge('bob'),
      service.getBadgeSnapshot('bob'),
    ]);
    const versions = results.map((r) =>
      r && 'badge' in r ? (r.badge as { version: number }).version : (r as { version: number }).version,
    );
    expect(new Set(versions).size).toBe(4);
    expect([...versions].sort((a, b) => a - b)).toEqual(versions);
  });
});
