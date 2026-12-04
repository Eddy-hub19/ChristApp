import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CommentaryController } from './commentary.controller';
import { CommentaryService } from './commentary.service';

@Module({
  imports: [PrismaModule],
  providers: [CommentaryService],
  controllers: [CommentaryController],
})
export class CommentaryModule {}
