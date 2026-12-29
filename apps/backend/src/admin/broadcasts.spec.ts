import { BroadcastsService, parseContent } from './broadcasts.service';

const make = () => {
  const rows = new Map<string, any>();
  const prisma = {
    broadcast: {
      findUnique: async ({ where }: any) => [...rows.values()].find((r) => r.requestId === where.requestId) ?? null,
      findMany: async () => [...rows.values()].filter((r) => r.status === 'scheduled'),
      create: async ({ data }: any) => {
        const row = { id: `b${rows.size + 1}`, ...data };
        rows.set(row.id, row);
        return { ...row };
      },
      update: async ({ where, data }: any) => Object.assign(rows.get(where.id), data),
      updateMany: async ({ where, data }: any) => {
        const r = rows.get(where.id);
        if (!r || r.status !== where.status) return { count: 0 };
        Object.assign(r, data);
        return { count: 1 };
      },
    },
    user: { findMany: async () => [{ id: 'u1' }], count: async () => 3 },
  };
  const push = { broadcast: jest.fn(async () => ({ users: 1, devices: 2, sent: 2, failed: 0, removed: 0 })) };
  const banners = { createBanner: jest.fn(async () => ({ id: 'x' })) };
  return { service: new BroadcastsService(prisma as never, push as never, banners as never), rows, push, banners };
};
const input = { requestId: 'request-1', title: 'Привет', body: 'Текст', audience: 'all', push: true };

describe('broadcasts', () => {
  it('повторный запрос не отправляет второй раз', async () => {
    const { service, push } = make();
    const first = await service.create('boss', input);
    const again = await service.create('boss', input);
    expect(again.id).toBe(first.id);
    expect(first.status).toBe('sent');
    expect(first.sent).toBe(2);
    expect(push.broadcast).toHaveBeenCalledTimes(1);
  });

  it('по расписанию уходит один раз и не раньше срока', async () => {
    const { service, push, rows } = make();
    const at = new Date(Date.now() + 3600_000);
    await service.create('boss', { ...input, scheduledAt: at.toISOString() });
    expect(push.broadcast).not.toHaveBeenCalled();
    await Promise.all([service.tick(at), service.tick(at)]);
    expect(push.broadcast).toHaveBeenCalledTimes(1);
    expect(rows.get('b1').status).toBe('sent');
  });

  it('отклоняет неверный ввод', async () => {
    const { service } = make();
    await expect(service.create('boss', { ...input, push: false })).rejects.toThrow('no_channel');
    await expect(service.create('boss', { ...input, audience: 'testers', bannerHours: 2 })).rejects.toThrow('banner_only_for_all');
    await expect(service.create('boss', { ...input, requestId: 'x' })).rejects.toThrow('invalid_request_id');
    expect(() => parseContent({ ...input, url: '//evil.example' })).toThrow('invalid_url');
  });
});
