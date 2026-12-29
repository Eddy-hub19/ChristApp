import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { userActivity } from 'src/chat/activity.registry';
import { presence } from 'src/chat/presence.registry';
import { KingdomGateway } from 'src/kingdom/kingdom.gateway';
import { PrismaService } from 'src/prisma/prisma.service';
import { backgroundTasks } from './background-tasks';

const TZ = 'Europe/Kyiv';
const KEEP_DAYS = 400;

export const kyivDay = (now: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));

/** Раз в минуту отмечает, кто сейчас в приложении и чем занят. Одна строка на человека, раздел и день. */
@Injectable()
export class ActivityDaysService implements OnModuleInit, OnModuleDestroy {
  private stop: (() => void) | null = null;
  private day = '';
  private seen = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly kingdom: KingdomGateway,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.stop = backgroundTasks.schedule('activity-sample', 60_000, () => this.sample());
  }

  onModuleDestroy() {
    this.stop?.();
  }

  private current(): Array<[section: string, userId: string]> {
    const out: Array<[string, string]> = presence.onlineUserIds().map((id) => ['app', id]);
    for (const [id, a] of Object.entries(userActivity.snapshot())) out.push([a.kind === 'game' ? (a.game ?? 'game') : a.kind, id]);
    for (const id of this.kingdom.manager.playerIds()) out.push(['kingdom', id]);
    return out;
  }

  async sample(now = Date.now()) {
    const day = kyivDay(now);
    if (day !== this.day) {
      this.day = day;
      this.seen.clear();
      await this.prisma.activityDay.deleteMany({ where: { day: { lt: new Date(now - KEEP_DAYS * 86_400_000) } } });
    }
    const fresh = this.current().filter(([section, id]) => !this.seen.has(`${section}:${id}`));
    if (!fresh.length) return;
    // учётная запись могла быть только что удалена: берём лишь существующих
    const known = new Set((await this.prisma.user.findMany({ where: { id: { in: [...new Set(fresh.map(([, id]) => id))] } }, select: { id: true } })).map((u) => u.id));
    const rows = fresh.filter(([, id]) => known.has(id)).map(([section, userId]) => ({ day: new Date(`${day}T00:00:00Z`), section: section.slice(0, 16), userId }));
    if (rows.length) await this.prisma.activityDay.createMany({ data: rows, skipDuplicates: true });
    for (const [section, id] of fresh) this.seen.add(`${section}:${id}`);
  }
}
