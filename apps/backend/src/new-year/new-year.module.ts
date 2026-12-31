import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { ChatModule } from 'src/chat/chat.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { NewYearController } from './new-year.controller';
import { NewYearService } from './new-year.service';

@Module({
  imports: [PrismaModule, AuthModule, ChatModule],
  controllers: [NewYearController],
  providers: [NewYearService],
  exports: [NewYearService],
})
export class NewYearModule {}
