import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { FlockModule } from 'src/flock/flock.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { CloudinaryModule } from 'src/cloudinary/cloudinary.module';
import { KingdomEconomyService } from './economy/economy';
import { KingdomBugsController } from './kingdom.bugs.controller';
import { KingdomBugsService } from './kingdom.bugs.service';
import { KingdomController } from './kingdom.controller';
import { KingdomGateway } from './kingdom.gateway';
import { KingdomShopService } from './kingdom.shop';
import { KingdomSeasonService } from './kingdom.season.service';
import { PrismaKingdomStore, PrismaKingdomTestStore } from './kingdom.store';
import { KingdomTesterService } from './kingdom.tester';
import { KingdomTutorialController } from './tutorial/tutorial.controller';

/** «Королівство отари»: живе поверх інфраструктури «Отари» (авторизація, скіни, рубіни), власних сервісів не створює. */
@Module({
  imports: [AuthModule, PrismaModule, FlockModule, CloudinaryModule],
  controllers: [KingdomController, KingdomBugsController, KingdomTutorialController],
  providers: [KingdomGateway, PrismaKingdomStore, KingdomShopService, KingdomEconomyService, KingdomBugsService, PrismaKingdomTestStore, KingdomTesterService, KingdomSeasonService],
  exports: [KingdomSeasonService, KingdomGateway, KingdomEconomyService, KingdomBugsService, KingdomTesterService],
})
export class KingdomModule {}
