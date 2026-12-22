import { RefreshSessionCleanupService } from './refresh-session-cleanup.service';

describe('RefreshSessionCleanupService', () => {
  const build = (results: number[]) => {
    const exec = jest.fn();
    for (const r of results) exec.mockResolvedValueOnce(r);
    exec.mockResolvedValue(0);
    return { exec, service: new RefreshSessionCleanupService({ $executeRaw: exec } as never) };
  };

  it('удаляет пачками, пока пачка полная, и возвращает итог', async () => {
    const { exec, service } = build([1000, 1000, 37]);
    expect(await service.run()).toBe(2037);
    expect(exec).toHaveBeenCalledTimes(3);
  });

  it('одна неполная пачка — один запрос', async () => {
    const { exec, service } = build([5]);
    expect(await service.run()).toBe(5);
    expect(exec).toHaveBeenCalledTimes(1);
  });

  it('границы: просроченные и ротированные дольше grace; параметры — даты', async () => {
    const { exec, service } = build([0]);
    const now = Date.UTC(2026, 11, 22, 12, 0, 0);
    await service.run(now);
    const [strings, ...params] = exec.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    const sql = strings.join('?');
    expect(sql).toContain('"expiresAt" <');
    expect(sql).toContain('"isRevoked" = true AND "revokedAt" <');
    expect((params[0] as Date).getTime()).toBe(now);
    expect((params[1] as Date).getTime()).toBe(now - 30_000);
  });

  it('ошибка БД не пробрасывается (фоновая задача), параллельный запуск пропускается', async () => {
    const exec = jest.fn().mockRejectedValue(new Error('db down'));
    const service = new RefreshSessionCleanupService({ $executeRaw: exec } as never);
    await expect(service.run()).resolves.toBe(0);
    let release!: (n: number) => void;
    exec.mockReset().mockReturnValue(new Promise<number>((r) => (release = r)));
    const first = service.run();
    expect(await service.run()).toBe(0);
    release(0);
    await first;
    expect(exec).toHaveBeenCalledTimes(1);
  });
});
