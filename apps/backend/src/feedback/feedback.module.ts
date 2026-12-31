import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { PushModule } from 'src/push/push.module';
import { FeedbackMediaService } from './feedback-media.service';
import { FeedbackController, FeedbackFileController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

@Module({
  imports: [ConfigModule, PrismaModule, AuthModule, PushModule],
  controllers: [FeedbackFileController, FeedbackController],
  providers: [FeedbackService, FeedbackMediaService],
  exports: [FeedbackService],
})
export class FeedbackModule {}
