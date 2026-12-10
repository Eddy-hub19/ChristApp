import { normalizeAnnouncementHref, normalizeAnnouncementTitle } from './announcement-fields';

describe('announcement fields', () => {
  it('title: empty is null, trims, rejects too long and non-strings', () => {
    expect(normalizeAnnouncementTitle(undefined)).toEqual({ ok: true, value: null });
    expect(normalizeAnnouncementTitle('   ')).toEqual({ ok: true, value: null });
    expect(normalizeAnnouncementTitle(' Зимние карты ')).toEqual({ ok: true, value: 'Зимние карты' });
    expect(normalizeAnnouncementTitle('x'.repeat(61))).toEqual({ ok: false });
    expect(normalizeAnnouncementTitle(5)).toEqual({ ok: false });
  });

  it('href: only internal paths', () => {
    expect(normalizeAnnouncementHref('')).toEqual({ ok: true, value: null });
    expect(normalizeAnnouncementHref('/games/flock')).toEqual({ ok: true, value: '/games/flock' });
    expect(normalizeAnnouncementHref('/bible')).toEqual({ ok: true, value: '/bible' });
    for (const bad of ['https://evil.com', '//evil.com', 'javascript:alert(1)', '/a b', '/a?x=1', 'games/flock', '/' + 'a'.repeat(100)]) {
      expect(normalizeAnnouncementHref(bad)).toEqual({ ok: false });
    }
  });
});
