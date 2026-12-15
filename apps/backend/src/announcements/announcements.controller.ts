import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminAnnouncementsService } from 'src/admin/admin-announcements.service';
import { AdminStatsService } from 'src/admin/admin-stats.service';

/** Не чаще одного засчитанного прочтения в 2 с на человека: счётчик нельзя накрутить циклом запросов. */
const READ_MIN_GAP_MS = 2_000;

@Controller()
@UseGuards(JwtAuthGuard)
export class AnnouncementsController {
  private readonly lastReadAt = new Map<string, number>();

  constructor(
    private readonly announcements: AdminAnnouncementsService,
    private readonly stats: AdminStatsService,
  ) {}

  /** Баннер от админа, который сейчас показывается всем (или null). */
  @Get('announcements/active')
  active() {
    return this.announcements.active();
  }

  /** Показывать ли окно «Что нового» при запуске (переключатель в админке). */
  @Get('app/whats-new-popup')
  async whatsNewPopup() {
    return { enabled: await this.announcements.whatsNewPopupEnabled() };
  }

  /** Вид нижнего таб-бара (настраивается в админке). */
  @Get('app/tab-bar')
  tabBar() {
    return this.announcements.tabBarConfig();
  }

  /** Какие промо-плашки крутятся над чатами (настраивается в админке). */
  @Get('app/promo-cards')
  promoCards() {
    return this.announcements.promoCardsConfig();
  }

  /** Анонимный учёт: человек открыл главу книги (код USFM, например GEN). */
  @Post('stats/bible-read')
  @HttpCode(204)
  async bibleRead(
    @Req() req: { user: { id: string } },
    @Body() body: { bookId?: unknown },
  ) {
    const bookId = typeof body?.bookId === 'string' ? body.bookId.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{3}$/.test(bookId)) throw new BadRequestException('invalid_book');
    const now = Date.now();
    const prev = this.lastReadAt.get(req.user.id) ?? 0;
    if (now - prev < READ_MIN_GAP_MS) return;
    this.lastReadAt.set(req.user.id, now);
    if (this.lastReadAt.size > 5000) this.lastReadAt.clear();
    await this.stats.recordBibleRead(bookId);
  }
}
