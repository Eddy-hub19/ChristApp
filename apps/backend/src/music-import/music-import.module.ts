import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { CloudinaryModule } from 'src/cloudinary/cloudinary.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { RadioModule } from 'src/radio/radio.module';
import { MusicImportController } from './music-import.controller';
import { MusicImportGateway } from './music-import.gateway';
import { MusicImportService } from './music-import.service';
import { YtDlpService } from './ytdlp.service';

@Module({
  imports: [AuthModule, PrismaModule, CloudinaryModule, RadioModule],
  controllers: [MusicImportController],
  providers: [MusicImportService, MusicImportGateway, YtDlpService],
})
export class MusicImportModule {}
