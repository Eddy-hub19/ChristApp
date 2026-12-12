import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { STICKER_MAX_BYTES, StickersService } from './stickers.service';

type AuthedReq = { user: { id: string } };

/** Личный пак стикеров (закрытый: список и удаление - только владельцу). */
@Controller('stickers')
@UseGuards(JwtAuthGuard)
export class StickersController {
  constructor(private readonly stickers: StickersService) {}

  @Get('mine')
  mine(@Req() req: AuthedReq) {
    return this.stickers.listMine(req.user.id);
  }

  /** Один уже нарезанный клиентом стикер (PNG) в поле `file`. */
  @Post('mine')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: STICKER_MAX_BYTES },
    }),
  )
  add(
    @Req() req: AuthedReq,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException({ code: 'no_file' });
    return this.stickers.add(req.user.id, file.buffer);
  }

  @Delete('mine/:id')
  @HttpCode(204)
  async remove(@Req() req: AuthedReq, @Param('id') id: string) {
    await this.stickers.remove(req.user.id, id);
  }
}
