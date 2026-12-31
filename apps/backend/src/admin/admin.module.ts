import { ChannelsModule } from 'src/channels/channels.module';
import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AdminController } from './admin.controller';
import { ChatModule } from 'src/chat/chat.module';
import { FlockModule } from 'src/flock/flock.module';
import { PushModule } from 'src/push/push.module';
import { WatchPartyModule } from 'src/watch-party/watch-party.module';
import { PuzzleUserImagesModule } from 'src/chat/puzzle/user-images/puzzle-user-images.module';
import { ServerMetricsService } from './server-metrics.service';
import { CpuBenchmarkService } from './cpu-benchmark.service';
import { DbLatencyService } from './db-latency.service';
import { APP_FILTER } from '@nestjs/core';
import { AdminOverviewService } from './admin-overview.service';
import { ErrorLogFilter } from './error-log';
import { AdminHubController } from './admin-hub.controller';
import { AdminInsightsService } from './admin-insights.service';
import { KingdomModule } from 'src/kingdom/kingdom.module';
import { AdminPromoService } from './admin-promo.service';
import { TaskHistoryService } from './task-history.service';
import { RestrictionsService } from './restrictions.service';
import { ErrorEventsService } from './error-events.service';
import { FlagsService } from './flags.service';
import { CommunityService } from './community.service';
import { AdminCommunityController, MessageReportController } from './community.controller';
import { AdminContentController } from './content.controller';
import { BroadcastsService } from './broadcasts.service';
import { AdminBroadcastsController } from './broadcasts.controller';
import { AdminFlagsController, AppStatusController } from './flags.controller';
import { AdminGamesService } from './games/games.service';
import { AdminGamesController } from './games/games.controller';
import { ActivityDaysService } from './activity-days.service';
import { InfraService } from './infra/infra.service';
import { InfraController } from './infra/infra.controller';
import { AdminErrorsController, ClientErrorsController } from './errors.controller';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminKingdomEconomyController } from './admin-kingdom-economy.controller';
import { FeedbackModule } from 'src/feedback/feedback.module';
import { NewYearModule } from 'src/new-year/new-year.module';
import { AdminNewYearController } from './admin-new-year.controller';
import { AdminFeedbackController } from './admin-feedback.controller';
import { AdminKingdomBugsController } from './admin-kingdom-bugs.controller';
import { AdminKingdomTestersController } from './admin-kingdom-testers.controller';
import { AdminKingdomSeasonController } from './admin-kingdom-season.controller';
import { AdminWinterSkinsController } from './admin-winter-skins.controller';
import { AdminFrostValleyController } from './admin-frost-valley.controller';
import { PromoController } from './promo.controller';
import { AnnouncementsModule } from 'src/announcements/announcements.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ChatModule,
    FlockModule,
    KingdomModule,
    PuzzleUserImagesModule,
    PushModule,
    WatchPartyModule,
    AnnouncementsModule,
    ChannelsModule,
    FeedbackModule,
    NewYearModule,
  ],
  controllers: [AdminController, AdminHubController, PromoController, AdminKingdomBugsController, AdminKingdomTestersController, AdminKingdomSeasonController, AdminWinterSkinsController, AdminKingdomEconomyController, AdminErrorsController, ClientErrorsController, InfraController, AdminGamesController, AdminFlagsController, AppStatusController, AdminBroadcastsController, AdminCommunityController, MessageReportController, AdminContentController, AdminFeedbackController, AdminNewYearController, AdminFrostValleyController],
  providers: [
    ServerMetricsService,
    DbLatencyService,
    AdminOverviewService,
    AdminInsightsService,
    AdminPromoService,
    TaskHistoryService,
    RestrictionsService,
    ErrorEventsService,
    FlagsService,
    CommunityService,
    BroadcastsService,
    AdminGamesService,
    ActivityDaysService,
    InfraService,
    AdminAuditInterceptor,
    { provide: APP_FILTER, useClass: ErrorLogFilter },
    {
      provide: CpuBenchmarkService,
      useFactory: () => new CpuBenchmarkService(),
    },
  ],
})
export class AdminModule {}
