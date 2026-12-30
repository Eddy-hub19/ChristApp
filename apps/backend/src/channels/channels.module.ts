import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from 'src/auth/auth.module';
import { ChatModule } from 'src/chat/chat.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { PushModule } from 'src/push/push.module';
import { ChannelExtrasService } from './channel-extras.service';
import { ChannelMediaService } from './channel-media.service';
import { ChannelPollService } from './channel-poll';
import { ChannelMediaController, ChannelPublicController, ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';

@Module({
  imports: [ConfigModule, PrismaModule, AuthModule, ChatModule, PushModule],
  // медиа-контроллер первым: его путь `channels/media/:id` не должен перехватываться `channels/:ref`
  controllers: [ChannelMediaController, ChannelPublicController, ChannelsController],
  providers: [ChannelsService, ChannelMediaService, ChannelExtrasService, ChannelPollService],
  exports: [ChannelsService],
})
export class ChannelsModule {}
