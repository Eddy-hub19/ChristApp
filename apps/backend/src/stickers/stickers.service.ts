import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { PrismaService } from 'src/prisma/prisma.service';

/** Один стикер - PNG до 700 КБ (клиент режет лист и сжимает до 512 px). */
export const STICKER_MAX_BYTES = 700 * 1024;
/** Размер личного пака. */
export const USER_STICKERS_MAX = 80;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function isPng(buffer: Buffer): boolean {
  return buffer.length > 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE);
}

/** Личный закрытый пак: список видит только владелец, чужой стикер удалить нельзя. */
@Injectable()
export class StickersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async listMine(userId: string) {
    const rows = await this.prisma.userSticker.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, url: true, width: true, height: true },
    });
    return { stickers: rows, max: USER_STICKERS_MAX };
  }

  async add(userId: string, buffer: Buffer) {
    if (!isPng(buffer)) throw new BadRequestException({ code: 'not_png' });
    if (buffer.length > STICKER_MAX_BYTES)
      throw new BadRequestException({ code: 'too_large' });
    if (!this.cloudinary.isReady())
      throw new ServiceUnavailableException({ code: 'upload_unavailable' });
    const count = await this.prisma.userSticker.count({ where: { userId } });
    if (count >= USER_STICKERS_MAX)
      throw new ConflictException({ code: 'pack_full' });
    const image = await this.cloudinary.uploadUserSticker(buffer, userId);
    return this.prisma.userSticker.create({
      data: {
        userId,
        url: image.url,
        width: image.width,
        height: image.height,
      },
      select: { id: true, url: true, width: true, height: true },
    });
  }

  async remove(userId: string, id: string) {
    const res = await this.prisma.userSticker.deleteMany({
      where: { id, userId },
    });
    if (res.count === 0) throw new NotFoundException({ code: 'not_found' });
  }
}
