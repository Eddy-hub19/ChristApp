import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from 'src/prisma/prisma.module';
import { JwtStrategy } from './jwt.strategy';
import { AuthRateLimiter } from './auth-rate-limiter';
import { GoogleAuthService } from './google-auth.service';
import { PasswordResetService } from './password-reset.service';

import { RefreshSessionCleanupService } from './refresh-session-cleanup.service';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const jwtSecret = configService.get<string>('JWT_SECRET');

        if (!jwtSecret) {
          throw new Error('JWT_SECRET is not defined');
        }

        const expiresIn =
          configService.get<string>('JWT_ACCESS_EXPIRES_IN')?.trim() || '7d';

        return {
          secret: jwtSecret,
          signOptions: {
            expiresIn:
              expiresIn as import('jsonwebtoken').SignOptions['expiresIn'],
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, AuthRateLimiter, GoogleAuthService, PasswordResetService, RefreshSessionCleanupService],
  exports: [JwtModule, AuthService, PasswordResetService],
})
export class AuthModule {}
