import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { MusicImportService } from './music-import.service';

@Controller('api/music')
@UseGuards(JwtAuthGuard)
export class MusicImportController {
  constructor(private readonly imports: MusicImportService) {}

  /** Запускает фоновый импорт и сразу отвечает 202: ход работы приходит по сокету `/music-import`. */
  @Post('import-playlist')
  @HttpCode(202)
  start(@Body() body: { url?: unknown; roomId?: unknown }, @Req() req: { user: { id: string } }) {
    return this.imports.start(req.user.id, body?.url, body?.roomId);
  }

  /** Снимок задачи: клиент берёт его после обрыва сокета, чтобы не потерять готовые треки. */
  @Get('import-playlist/:jobId')
  snapshot(@Param('jobId') jobId: string, @Req() req: { user: { id: string } }) {
    return this.imports.snapshot(req.user.id, jobId);
  }
}
