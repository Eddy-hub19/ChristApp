import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { FlockModule } from 'src/flock/flock.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { MemorizeController } from './memorize.controller';
import { MemorizeService } from './memorize.service';

@Module({
  imports: [AuthModule, PrismaModule, FlockModule],
  controllers: [MemorizeController],
  providers: [MemorizeService],
  exports: [MemorizeService],
})
export class MemorizeModule {}
