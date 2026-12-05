import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

/** Часовой пояс, по которому считаем «день» и «час» (как окно ночной карты Овечек). */
const STATS_TZ = 'Europe/Kyiv';
const DAY_MS = 24 * 60 * 60 * 1000;

export type AdminStats = {
  days: number;
  totals: { users: number; new7d: number; new30d: number };
  /** Регистрации по дням (каждый день периода, пустые = 0), по возрастанию даты. */
  registrations: Array<{ day: string; count: number }>;
  /** Активность по часам суток (0-23): сообщения и число разных авторов за последние 14 дней. */
  hourly: Array<{ hour: number; messages: number; senders: number }>;
  /** Самые читаемые книги Библии за период: код книги (USFM) и число открытых глав. */
  books: Array<{ bookId: string; reads: number }>;
  tz: string;
};

/** «YYYY-MM-DD» для даты в часовом поясе статистики. */
function dayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STATS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

@Injectable()
export class AdminStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(rawDays: number): Promise<AdminStats> {
    const days = [7, 30, 90].includes(rawDays) ? rawDays : 30;
    const now = Date.now();

    const [users, new7d, new30d, regRows, hourRows, bookRows] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({
          where: { createdAt: { gte: new Date(now - 7 * DAY_MS) } },
        }),
        this.prisma.user.count({
          where: { createdAt: { gte: new Date(now - 30 * DAY_MS) } },
        }),
        this.prisma.$queryRaw<Array<{ d: string; c: number }>>(Prisma.sql`
          SELECT to_char(("createdAt" AT TIME ZONE ${STATS_TZ})::date, 'YYYY-MM-DD') AS d, count(*)::int AS c
          FROM "User"
          WHERE "createdAt" >= now() - make_interval(days => ${days + 1})
          GROUP BY 1`),
        this.prisma.$queryRaw<
          Array<{ h: number; m: number; s: number }>
        >(Prisma.sql`
          SELECT extract(hour FROM "createdAt" AT TIME ZONE ${STATS_TZ})::int AS h,
                 count(*)::int AS m,
                 count(DISTINCT "senderId")::int AS s
          FROM "Message"
          WHERE "createdAt" >= now() - interval '14 days'
          GROUP BY 1`),
        this.prisma.$queryRaw<Array<{ b: string; r: number }>>(Prisma.sql`
          SELECT "bookId" AS b, sum(reads)::int AS r
          FROM "BibleReadDaily"
          WHERE day >= (now() AT TIME ZONE ${STATS_TZ})::date - ${days}::int
          GROUP BY 1
          ORDER BY 2 DESC
          LIMIT 15`),
      ]);

    const byDay = new Map(regRows.map((r) => [r.d, r.c]));
    const registrations: AdminStats['registrations'] = [];
    for (let i = days - 1; i >= 0; i--) {
      const key = dayKey(new Date(now - i * DAY_MS));
      registrations.push({ day: key, count: byDay.get(key) ?? 0 });
    }

    const byHour = new Map(hourRows.map((r) => [r.h, r]));
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      messages: byHour.get(hour)?.m ?? 0,
      senders: byHour.get(hour)?.s ?? 0,
    }));

    return {
      days,
      totals: { users, new7d, new30d },
      registrations,
      hourly,
      books: bookRows.map((r) => ({ bookId: r.b, reads: r.r })),
      tz: STATS_TZ,
    };
  }

  /** Анонимно считает открытую главу: +1 к книге за сегодня (без пользователя). */
  async recordBibleRead(bookId: string): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO "BibleReadDaily" ("day", "bookId", "reads")
      VALUES ((now() AT TIME ZONE ${STATS_TZ})::date, ${bookId}, 1)
      ON CONFLICT ("day", "bookId") DO UPDATE SET "reads" = "BibleReadDaily"."reads" + 1`);
  }
}
