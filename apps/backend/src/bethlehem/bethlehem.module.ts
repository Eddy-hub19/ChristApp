import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AnnouncementsModule } from 'src/announcements/announcements.module';
import { BethlehemAdminController } from './bethlehem.admin.controller';
import { BethlehemGateway } from './bethlehem.gateway';
import { BethlehemService } from './bethlehem.service';

@Module({
  imports: [AuthModule, PrismaModule, AnnouncementsModule],
  controllers: [BethlehemAdminController],
  providers: [BethlehemService, BethlehemGateway],
})
export class BethlehemModule {}
