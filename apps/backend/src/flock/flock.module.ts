import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { FriendsModule } from 'src/friends/friends.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { FlockController } from './flock.controller';
import { FlockDailyService } from './flock.daily.service';
import { FlockGateway } from './flock.gateway';
import { FlockRubiesService } from './flock.rubies.service';
import { FlockQuestsService } from './flock.quests.service';
import { FlockAchievementsService } from './flock.achievements.service';

import { FlockValleyService } from './flock.valley.service';

@Module({
  imports: [AuthModule, PrismaModule, FriendsModule],
  controllers: [FlockController],
  providers: [FlockGateway, FlockRubiesService, FlockDailyService, FlockQuestsService, FlockAchievementsService, FlockValleyService],
  exports: [FlockRubiesService, FlockGateway, FlockValleyService],
})
export class FlockModule {}
