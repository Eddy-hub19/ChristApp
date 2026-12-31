import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { parseValleySettings, setValleySettings, valleyAvailable, valleySettings } from './flock.valley';

const KEY = 'flockFrostValley';

/** Настройки доступности «Рождественской истории»: читаются при старте, меняются из админки без деплоя. */
@Injectable()
export class FlockValleyService implements OnModuleInit {
  private readonly logger = new Logger(FlockValleyService.name);

  constructor(@Optional() private readonly prisma?: PrismaService) {}

  async onModuleInit() {
    try {
      const row = await this.prisma?.appSetting.findUnique({ where: { key: KEY } });
      if (row) setValleySettings(parseValleySettings(JSON.parse(row.value)));
    } catch (e) {
      this.logger.warn(`frost valley settings not loaded: ${String(e)}`);
    }
  }

  get() {
    return { ...valleySettings(), available: valleyAvailable() };
  }

  async save(raw: unknown) {
    const next = parseValleySettings(raw);
    const value = JSON.stringify(next);
    await this.prisma?.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
    setValleySettings(next);
    return this.get();
  }
}
