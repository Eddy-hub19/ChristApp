import { BadRequestException, ForbiddenException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FeedbackAttachment } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { FEEDBACK_LIMITS } from './feedback-rules';

const TOKEN_TTL_SEC = 6 * 3600;
const PENDING_TTL_MS = 7 * 24 * 3600_000;
const FORMATS = 'jpg,png,webp,gif,heic';

/** Скриншоты отзывов: всегда `authenticated`; клиент получает лишь адрес нашего сервера с короткоживущим пропуском. */
@Injectable()
export class FeedbackMediaService {
  private readonly logger = new Logger(FeedbackMediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private credentials() {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')?.trim();
    if (!cloudName || !apiKey || !apiSecret) throw new ServiceUnavailableException('uploads_unavailable');
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
    return { cloudName, apiKey, apiSecret };
  }

  async sign(userId: string) {
    const { cloudName, apiKey, apiSecret } = this.credentials();
    const recent = await this.prisma.feedbackAttachment.count({ where: { userId, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (recent >= FEEDBACK_LIMITS.uploadsPerHour) throw new BadRequestException('too_many_uploads');
    void this.dropStale(userId);
    const publicId = `christapp/feedback/${userId}/${randomUUID()}`;
    const params = {
      timestamp: Math.floor(Date.now() / 1000),
      public_id: publicId,
      type: 'authenticated',
      allowed_formats: FORMATS,
      transformation: 'c_limit,w_2048,h_2048,q_auto',
    };
    const signature = cloudinary.utils.api_sign_request(params, apiSecret);
    const file = await this.prisma.feedbackAttachment.create({ data: { userId, publicId } });
    return { id: file.id, uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, fields: { ...params, signature, api_key: apiKey }, maxBytes: FEEDBACK_LIMITS.maxBytes };
  }

  async complete(id: string, userId: string) {
    this.credentials();
    const file = await this.prisma.feedbackAttachment.findUnique({ where: { id } });
    if (!file || file.userId !== userId) throw new ForbiddenException('asset_forbidden');
    const info = (await cloudinary.api.resource(file.publicId, { resource_type: 'image', type: 'authenticated' }).catch(() => null)) as { bytes?: number; format?: string } | null;
    if (!info?.format) throw new BadRequestException('upload_not_found');
    if ((info.bytes ?? 0) > FEEDBACK_LIMITS.maxBytes) {
      await this.destroy([file]);
      throw new BadRequestException('file_too_large');
    }
    const ready = await this.prisma.feedbackAttachment.update({ where: { id }, data: { ready: true, format: info.format } });
    return { id: ready.id, url: this.urlFor(ready, userId) };
  }

  urlFor(file: { id: string }, viewerId: string) {
    const body = `${file.id}.${viewerId}.${Math.floor(Date.now() / 1000) + TOKEN_TTL_SEC}`;
    return `/feedback/media/${file.id}?t=${Buffer.from(body).toString('base64url')}.${this.mac(body)}`;
  }

  /** Пропуск выдаётся только автору и администратору, поэтому достаточно проверить подпись и срок. */
  validToken(id: string, token: string) {
    const [data, mac] = token.split('.');
    if (!data || !mac) return false;
    const body = Buffer.from(data, 'base64url').toString();
    const expected = Buffer.from(this.mac(body));
    if (expected.length !== Buffer.byteLength(mac) || !timingSafeEqual(expected, Buffer.from(mac))) return false;
    const [fileId, , exp] = body.split('.');
    return fileId === id && Number(exp) > Date.now() / 1000;
  }

  private mac(body: string) {
    const secret = this.config.get<string>('JWT_SECRET');
    if (!secret) throw new ServiceUnavailableException('media_unavailable');
    return createHmac('sha256', `${secret}:feedback-media`).update(body).digest('base64url');
  }

  originUrl(file: FeedbackAttachment) {
    this.credentials();
    return cloudinary.url(file.publicId, { resource_type: 'image', type: 'authenticated', sign_url: true, secure: true, ...(file.format ? { format: file.format } : {}) });
  }

  private async destroy(files: FeedbackAttachment[]) {
    if (!files.length) return;
    try {
      this.credentials();
      for (const f of files) await cloudinary.uploader.destroy(f.publicId, { resource_type: 'image', type: 'authenticated', invalidate: true });
    } catch (e) {
      this.logger.warn(`destroy feedback files: ${String(e)}`);
    }
    await this.prisma.feedbackAttachment.deleteMany({ where: { id: { in: files.map((f) => f.id) } } });
  }

  /** Загруженное, но так и не отправленное. */
  private async dropStale(userId: string) {
    await this.destroy(await this.prisma.feedbackAttachment.findMany({ where: { userId, feedbackId: null, createdAt: { lt: new Date(Date.now() - PENDING_TTL_MS) } }, take: 20 }));
  }
}
