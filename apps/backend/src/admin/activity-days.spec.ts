import { userActivity } from 'src/chat/activity.registry';
import { presence } from 'src/chat/presence.registry';
import { ActivityDaysService, kyivDay } from './activity-days.service';

describe('активность по дням', () => {
  it('день считается по Киеву', () => {
    expect(kyivDay(Date.UTC(2026, 5, 1, 22, 30))).toBe('2026-06-02');
  });

  it('пишет человека один раз за день на раздел и пропускает удалённых', async () => {
    jest.spyOn(presence, 'onlineUserIds').mockReturnValue(['u1', 'gone']);
    jest.spyOn(userActivity, 'snapshot').mockReturnValue({ u1: { kind: 'game', game: 'flock' } });
    const createMany = jest.fn(async () => ({ count: 2 }));
    const prisma = { activityDay: { createMany, deleteMany: jest.fn() }, user: { findMany: jest.fn(async () => [{ id: 'u1' }]) } };
    const svc = new ActivityDaysService(prisma as never, { manager: { playerIds: () => ['u1'] } } as never);
    await svc.sample();
    expect((createMany.mock.calls[0] as unknown[])[0]).toMatchObject({ data: [{ section: 'app', userId: 'u1' }, { section: 'flock', userId: 'u1' }, { section: 'kingdom', userId: 'u1' }] });
    // «gone» отмечен как просмотренный только после записи, повторно те же пары не пишутся
    prisma.user.findMany.mockResolvedValue([]);
    await svc.sample();
    expect(createMany).toHaveBeenCalledTimes(1);
  });
});
