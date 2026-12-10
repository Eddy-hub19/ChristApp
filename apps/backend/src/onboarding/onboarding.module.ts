import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { FlockModule } from 'src/flock/flock.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  imports: [AuthModule, PrismaModule, FlockModule],
  controllers: [OnboardingController],
  providers: [OnboardingService],
})
export class OnboardingModule {}
