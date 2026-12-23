import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { TtlCache } from 'src/common/ttl-cache';
import { PROMO_DEFAULT, normalizePromoCards, type PromoCardsConfig } from './promo-cards';

const HOUR_MS = 60 * 60 * 1000;
/** Конфиг приложения читают все клиенты при каждом запуске/фокусе, а меняет его только админ: 30 с кэша + сброс при записи. */
const APP_CONFIG_TTL_MS = 30_000;

@Injectable()
export class AdminAnnouncementsService {
  private readonly cache = new TtlCache<unknown>(APP_CONFIG_TTL_MS, 10);

  constructor(private readonly prisma: PrismaService) {}

  /** Новый баннер: виден всем `hours` часов. Предыдущие активные закрываем - одновременно показываем только один. */
  async createBanner(text: string, hours: number, createdBy: string | null, title: string | null = null, actionHref: string | null = null) {
    const now = new Date();
    await this.prisma.announcement.updateMany({
      where: { expiresAt: { gt: now } },
      data: { expiresAt: now },
    });
    const created = await this.prisma.announcement.create({
      data: { text, title, actionHref, createdBy, expiresAt: new Date(now.getTime() + hours * HOUR_MS) },
    });
    this.cache.invalidate('active');
    return created;
  }

  /** Последние объявления с признаком «сейчас показывается». */
  async list() {
    const now = Date.now();
    const rows = await this.prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
    });
    return rows.map((r) => ({
      id: r.id,
      text: r.text,
      title: r.title,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      active: r.expiresAt.getTime() > now,
    }));
  }

  /** Снять баннер досрочно. */
  async stop(id: string) {
    await this.prisma.announcement.updateMany({
      where: { id, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() },
    });
    this.cache.invalidate('active');
    return { ok: true };
  }

  /** Показывать ли пользователям окно «Что нового» при запуске (по умолчанию да). */
  whatsNewPopupEnabled(): Promise<boolean> {
    return this.cache.get('whatsNewPopup', async () => {
      const row = await this.prisma.appSetting.findUnique({ where: { key: 'whatsNewPopup' } });
      return row ? row.value !== 'off' : true;
    }) as Promise<boolean>;
  }

  async setWhatsNewPopup(enabled: boolean) {
    const value = enabled ? 'on' : 'off';
    await this.prisma.appSetting.upsert({
      where: { key: 'whatsNewPopup' },
      create: { key: 'whatsNewPopup', value },
      update: { value },
    });
    this.cache.invalidate('whatsNewPopup');
    return { enabled };
  }

  /** Вид таб-бара для всех пользователей: подписи под иконками и «пузырёк» у активной вкладки. */
  tabBarConfig(): Promise<{ labels: boolean; activeBubble: boolean }> {
    return this.cache.get('tabBar', async () => {
      const row = await this.prisma.appSetting.findUnique({ where: { key: 'tabBar' } });
      let labels = true;
      let activeBubble = false;
      if (row) {
        try {
          const v = JSON.parse(row.value) as { labels?: unknown; activeBubble?: unknown };
          if (typeof v.labels === 'boolean') labels = v.labels;
          if (typeof v.activeBubble === 'boolean') activeBubble = v.activeBubble;
        } catch {
          /* битое значение: дефолты */
        }
      }
      return { labels, activeBubble };
    }) as Promise<{ labels: boolean; activeBubble: boolean }>;
  }

  async setTabBarConfig(cfg: { labels: boolean; activeBubble: boolean }) {
    const value = JSON.stringify(cfg);
    await this.prisma.appSetting.upsert({
      where: { key: 'tabBar' },
      create: { key: 'tabBar', value },
      update: { value },
    });
    this.cache.invalidate('tabBar');
    return cfg;
  }

  /** Плашки над чатами: какие карточки слева (игры) и справа (разделы) крутятся каждые 30 минут. */
  promoCardsConfig(): Promise<PromoCardsConfig> {
    return this.cache.get('promoCards', async () => {
      const row = await this.prisma.appSetting.findUnique({ where: { key: 'promoCards' } });
      if (!row) return { ...PROMO_DEFAULT };
      try {
        return normalizePromoCards(JSON.parse(row.value));
      } catch {
        return { ...PROMO_DEFAULT };
      }
    }) as Promise<PromoCardsConfig>;
  }

  async setPromoCardsConfig(cfg: PromoCardsConfig) {
    const value = JSON.stringify(cfg);
    await this.prisma.appSetting.upsert({
      where: { key: 'promoCards' },
      create: { key: 'promoCards', value },
      update: { value },
    });
    this.cache.invalidate('promoCards');
    return cfg;
  }

  /** Баннер, который сейчас видят пользователи (или null). */
  async active() {
    type Active = { id: string; text: string; title: string | null; actionHref: string | null; createdAt: Date; expiresAt: Date } | null;
    return (await this.cache.get(
      'active',
      async () => {
        const row = await this.prisma.announcement.findFirst({
          where: { expiresAt: { gt: new Date() } },
          orderBy: { createdAt: 'desc' },
          select: { id: true, text: true, title: true, actionHref: true, createdAt: true, expiresAt: true },
        });
        return row ?? null;
      },
      // баннер с истёкшим сроком из кэша не отдаём, даже если TTL ещё не вышел
      (v) => !(v as Active) || (v as NonNullable<Active>).expiresAt.getTime() > Date.now(),
    )) as Active;
  }
}
