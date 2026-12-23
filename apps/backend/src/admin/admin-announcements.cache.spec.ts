import { AdminAnnouncementsService } from './admin-announcements.service';

describe('AdminAnnouncementsService: кэш app-config', () => {
  const build = () => {
    const prisma = {
      appSetting: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
      announcement: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({ id: 'a1' }),
      },
    };
    return { prisma, service: new AdminAnnouncementsService(prisma as never) };
  };

  it('повторные чтения конфигов не ходят в БД, параллельные делят один запрос', async () => {
    const { prisma, service } = build();
    await Promise.all([service.tabBarConfig(), service.tabBarConfig(), service.tabBarConfig()]);
    await service.tabBarConfig();
    await service.promoCardsConfig();
    await service.promoCardsConfig();
    await service.whatsNewPopupEnabled();
    await service.whatsNewPopupEnabled();
    expect(prisma.appSetting.findUnique).toHaveBeenCalledTimes(3);
  });

  it('запись из админки сразу сбрасывает кэш: следующее чтение видит новое значение', async () => {
    const { prisma, service } = build();
    expect(await service.tabBarConfig()).toEqual({ labels: true, activeBubble: false });
    prisma.appSetting.findUnique.mockResolvedValue({ value: JSON.stringify({ labels: false, activeBubble: true }) });
    await service.setTabBarConfig({ labels: false, activeBubble: true });
    expect(await service.tabBarConfig()).toEqual({ labels: false, activeBubble: true });

    expect(await service.whatsNewPopupEnabled()).toBe(true);
    prisma.appSetting.findUnique.mockResolvedValue({ value: 'off' });
    await service.setWhatsNewPopup(false);
    expect(await service.whatsNewPopupEnabled()).toBe(false);
  });

  it('баннер: создание и снятие сбрасывают кэш, истёкший баннер из кэша не отдаётся', async () => {
    const { prisma, service } = build();
    expect(await service.active()).toBeNull();
    prisma.announcement.findFirst.mockResolvedValue({ id: 'a1', text: 't', title: null, actionHref: null, createdAt: new Date(), expiresAt: new Date(Date.now() + 50) });
    await service.createBanner('t', 1, null);
    expect((await service.active())?.id).toBe('a1');
    await service.active();
    expect(prisma.announcement.findFirst).toHaveBeenCalledTimes(2);
    await new Promise((r) => setTimeout(r, 60));
    prisma.announcement.findFirst.mockResolvedValue(null);
    expect(await service.active()).toBeNull(); // срок истёк раньше TTL
    prisma.announcement.findFirst.mockResolvedValue({ id: 'a2', text: 'x', title: null, actionHref: null, createdAt: new Date(), expiresAt: new Date(Date.now() + 100000) });
    await service.stop('a2');
    expect((await service.active())?.id).toBe('a2');
  });
});
