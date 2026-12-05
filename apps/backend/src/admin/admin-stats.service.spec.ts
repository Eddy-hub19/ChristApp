import { AdminStatsService } from './admin-stats.service';
import { AdminAnnouncementsService } from './admin-announcements.service';

describe('AdminStatsService', () => {
  const make = (raw: unknown[][]) => {
    const queue = [...raw];
    const prisma = {
      user: { count: jest.fn().mockResolvedValue(10) },
      $queryRaw: jest.fn().mockImplementation(() => Promise.resolve(queue.shift() ?? [])),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    return { prisma, svc: new AdminStatsService(prisma as never) };
  };

  it('заполняет нулями каждый день периода и все 24 часа', async () => {
    const { svc } = make([[], [{ h: 9, m: 5, s: 2 }], [{ b: 'JHN', r: 7 }]]);
    const s = await svc.getStats(7);
    expect(s.registrations).toHaveLength(7);
    expect(s.registrations.every((r) => r.count === 0)).toBe(true);
    expect(s.hourly).toHaveLength(24);
    expect(s.hourly[9]).toEqual({ hour: 9, messages: 5, senders: 2 });
    expect(s.hourly[3].messages).toBe(0);
    expect(s.books).toEqual([{ bookId: 'JHN', reads: 7 }]);
  });

  it('неизвестный период сводится к 30 дням', async () => {
    const { svc } = make([[], [], []]);
    expect((await svc.getStats(5)).registrations).toHaveLength(30);
  });

  it('считает прочтение одним upsert-запросом', async () => {
    const { prisma, svc } = make([]);
    await svc.recordBibleRead('GEN');
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });
});

describe('AdminAnnouncementsService', () => {
  it('новый баннер закрывает предыдущие активные', async () => {
    const prisma = {
      announcement: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'a1' }),
      },
    };
    const svc = new AdminAnnouncementsService(prisma as never);
    await svc.createBanner('привет', 2, 'u1');
    expect(prisma.announcement.updateMany).toHaveBeenCalled();
    const data = prisma.announcement.create.mock.calls[0][0].data;
    expect(data.text).toBe('привет');
    expect(+data.expiresAt - Date.now()).toBeGreaterThan(1.9 * 3600_000);
  });
});
