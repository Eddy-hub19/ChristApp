import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { FlockModule } from 'src/flock/flock.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { KingdomController } from './kingdom.controller';
import { KingdomGateway } from './kingdom.gateway';
import { KingdomShopService } from './kingdom.shop';
import { PrismaKingdomStore } from './kingdom.store';

/** «Королівство отари»: живе поверх інфраструктури «Отари» (авторизація, скіни, рубіни), власних сервісів не створює. */
@Module({
  imports: [AuthModule, PrismaModule, FlockModule],
  controllers: [KingdomController],
  providers: [KingdomGateway, PrismaKingdomStore, KingdomShopService],
  exports: [KingdomGateway],
})
export class KingdomModule {}
