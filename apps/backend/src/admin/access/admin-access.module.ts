import { Global, Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AdminAccessController } from './admin-access.controller';
import { AdminAccessService } from './admin-access.service';

/** Глобальный: AdminGuard используется контроллерами из разных модулей. */
@Global()
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [AdminAccessController],
  providers: [AdminAccessService],
  exports: [AdminAccessService],
})
export class AdminAccessModule {}
