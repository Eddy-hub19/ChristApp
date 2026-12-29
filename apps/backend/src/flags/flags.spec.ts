import { adminRoles } from 'src/admin/access/role-registry';
import { flagGate } from './flag-gate';
import { bucketOf, flags, type FlagState } from './flag-registry';

const flag = (key: string, patch: Partial<FlagState>): FlagState => ({ key, audience: 'all', userIds: [], percent: 0, value: null, message: null, ...patch });

describe('feature flags', () => {
  beforeEach(() => {
    adminRoles.replace([['boss', 'super_admin']]);
    flags.replace([], []);
  });

  it('без строки всё открыто; аудитории ограничивают', () => {
    expect(flags.sectionOpen('radio', undefined)).toBe(true);
    flags.replace([flag('section.radio', { audience: 'testers' })], ['t1']);
    expect(['boss', 't1', 'u1'].map((u) => flags.sectionOpen('radio', u))).toEqual([true, true, false]);
    flags.replace([flag('section.radio', { audience: 'none' })], []);
    expect(flags.sectionOpen('radio', 'boss')).toBe(false);
    flags.replace([flag('section.radio', { audience: 'users', userIds: ['u1'] })], []);
    expect([flags.sectionOpen('radio', 'u1'), flags.sectionOpen('radio', 'u2')]).toEqual([true, false]);
  });

  it('процент: при увеличении никто не теряет доступ', () => {
    const ids = Array.from({ length: 200 }, (_, i) => `user-${i}`);
    const open = (percent: number) => {
      flags.replace([flag('section.cinema', { audience: 'percent', percent })], []);
      return ids.filter((id) => flags.sectionOpen('cinema', id));
    };
    const ten = open(10);
    const half = open(50);
    expect(ten.every((id) => half.includes(id))).toBe(true);
    expect(half.length).toBeGreaterThan(60);
    expect(open(100)).toHaveLength(200);
    expect(bucketOf('section.cinema', 'user-1')).toBeLessThan(100);
  });

  it('главы выше порога - только аудитории', () => {
    flags.replace([flag('kingdom.chapters', { audience: 'admins', value: 10 })], []);
    expect([flags.chapterOpen(10, 'u1'), flags.chapterOpen(11, 'u1'), flags.chapterOpen(11, 'boss')]).toEqual([true, false, true]);
  });

  it('HTTP: обслуживание закрывает всё, кроме входа, статуса и админки; сотрудников не касается', () => {
    const jwt = { verify: (t: string) => ({ sub: t }) } as never;
    const gate = flagGate(jwt);
    const hit = (path: string, user?: string) => {
      let code = 200;
      const res = { status: (c: number) => ((code = c), { json: () => undefined }) };
      gate({ method: 'GET', path, headers: user ? { authorization: `Bearer ${user}` } : {} } as never, res as never, () => undefined);
      return code;
    };
    flags.replace([flag('maintenance', { value: 1 })], []);
    expect(['/messages', '/users/me', '/health', '/auth/refresh', '/app-status', '/admin/flags'].map((p) => hit(p, 'u1'))).toEqual([503, 503, 200, 200, 200, 200]);
    expect(hit('/messages', 'boss')).toBe(200);
    flags.replace([flag('section.flock', { audience: 'none' })], []);
    expect([hit('/flock/profile', 'u1'), hit('/flocking', 'u1'), hit('/messages', 'u1')]).toEqual([403, 200, 200]);
  });
});
