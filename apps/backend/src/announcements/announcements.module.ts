import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AuthModule } from 'src/auth/auth.module';
import { AdminStatsService } from 'src/admin/admin-stats.service';
import { AdminAnnouncementsService } from 'src/admin/admin-announcements.service';
import { AnnouncementsController } from './announcements.controller';

/** Объявления-баннеры и анонимная статистика чтения: сервисы нужны и админке, и публичным эндпоинтам. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AnnouncementsController],
  providers: [AdminStatsService, AdminAnnouncementsService],
  exports: [AdminStatsService, AdminAnnouncementsService],
})
export class AnnouncementsModule {}
