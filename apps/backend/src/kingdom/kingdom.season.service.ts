import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { defaultSeason, parseSeason, seasonFlags, type SeasonId, type SeasonSettings } from './kingdom.season';

/** Настройки сезонов: в памяти, чтобы игровой цикл не ходил в БД; меняются только из админки. */
@Injectable()
export class KingdomSeasonService implements OnModuleInit {
  private readonly log = new Logger(KingdomSeasonService.name);
  private winter: SeasonSettings = defaultSeason();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      const row = await this.prisma.kingdomSeason.findUnique({ where: { id: 'winter' } });
      if (row) this.winter = parseSeason(row.settings);
    } catch (e) {
      // таблицы ещё нет (миграция не применена): сезон выключен, игра работает
      this.log.error(`season: ${String(e)}`);
    }
  }

  settings(): SeasonSettings {
    return this.winter;
  }

  flags(now = Date.now()): number {
    return seasonFlags(this.winter, now);
  }

  async save(raw: unknown, id: SeasonId = 'winter'): Promise<SeasonSettings> {
    const next = parseSeason(raw);
    const settings = next as unknown as Prisma.InputJsonValue;
    await this.prisma.kingdomSeason.upsert({ where: { id }, create: { id, settings }, update: { settings } });
    this.winter = next;
    return next;
  }
}
