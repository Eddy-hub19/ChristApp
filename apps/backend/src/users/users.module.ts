import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersController } from './users.controller';
import { CloudinaryModule } from 'src/cloudinary/cloudinary.module';
import { FriendsModule } from 'src/friends/friends.module';
import { ChatModule } from 'src/chat/chat.module';

@Module({
  imports: [CloudinaryModule, ChatModule, FriendsModule],
  providers: [UsersService, PrismaService],
  controllers: [UsersController],
})
export class UsersModule {}
