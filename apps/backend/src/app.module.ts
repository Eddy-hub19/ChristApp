import { ChannelsModule } from './channels/channels.module';
import { ActivityModule } from './activity/activity.module';
import { NewYearModule } from './new-year/new-year.module';
import { FeedbackModule } from './feedback/feedback.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { MessagesModule } from './messages/messages.module';
import { ChatModule } from './chat/chat.module';
import { VersesModule } from './verses/verses.module';
import { PushModule } from './push/push.module';
import { AdminAccessModule } from './admin/access/admin-access.module';
import { AdminModule } from './admin/admin.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { PuzzleUserImagesModule } from './chat/puzzle/user-images/puzzle-user-images.module';
import { WatchPartyModule } from './watch-party/watch-party.module';
import { FriendsModule } from './friends/friends.module';
import { FlockModule } from './flock/flock.module';
import { KingdomModule } from './kingdom/kingdom.module';
import { BethlehemModule } from './bethlehem/bethlehem.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { RadioModule } from './radio/radio.module';
import { MusicImportModule } from './music-import/music-import.module';
import { BackgroundsModule } from './backgrounds/backgrounds.module';
import { MemorizeModule } from './memorize/memorize.module';
import { StickersModule } from './stickers/stickers.module';
import { CommentaryModule } from './commentary/commentary.module';
import { LopukhinParserModule } from './parser/lopukhin/lopukhin-parser.module';

@Module({
  imports: [
    // env читает ./load-env (корневые .env.local / .env.development), свой .env бэкенда не используется
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    MessagesModule,
    ChatModule,
    VersesModule,
    PushModule,
    AdminAccessModule,
    AdminModule,
    AnnouncementsModule,
    PuzzleUserImagesModule,
    WatchPartyModule,
    FlockModule,
    KingdomModule,
    BethlehemModule,
    OnboardingModule,
    FriendsModule,
    RadioModule,
    MusicImportModule,
    BackgroundsModule,
    LopukhinParserModule,
    CommentaryModule,
    StickersModule,
    MemorizeModule,
    ActivityModule,
    NewYearModule,
    FeedbackModule,
    ChannelsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
