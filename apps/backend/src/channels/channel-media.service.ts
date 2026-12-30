import { BadRequestException, ForbiddenException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChannelAsset } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { PrismaService } from 'src/prisma/prisma.service';
import { CHANNEL_LIMITS, UPLOAD_KINDS, UploadKind } from './channel-rules';

const TOKEN_TTL_SEC = 6 * 3600;
const PENDING_TTL_MS = 24 * 3600_000;
type Delivery = 'upload' | 'authenticated';

/**
 * Файлы каналов в Cloudinary. Браузер грузит напрямую по подписи сервера; после загрузки сервер сам
 * проверяет размер и формат. Закрытые файлы лежат как `authenticated`, их ссылку клиент не получает:
 * байты идут через наш сервер после проверки доступа.
 */
@Injectable()
export class ChannelMediaService {
  private readonly logger = new Logger(ChannelMediaService.name);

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

  /** Параметры прямой загрузки. Секрет остаётся на сервере: клиент получает только подпись. */
  async sign(channelId: string, userId: string, kind: UploadKind, protectedFile: boolean) {
    const { cloudName, apiKey, apiSecret } = this.credentials();
    const recent = await this.prisma.channelAsset.count({
      where: { uploaderId: userId, createdAt: { gt: new Date(Date.now() - 3600_000) } },
    });
    if (recent >= CHANNEL_LIMITS.uploadsPerHour) throw new BadRequestException('too_many_uploads');
    void this.dropStalePending(userId);

    const rules = UPLOAD_KINDS[kind];
    const deliveryType: Delivery = protectedFile ? 'authenticated' : 'upload';
    const publicId = `christapp/channels/${channelId}/${randomUUID()}`;
    const params: Record<string, string | number> = {
      timestamp: Math.floor(Date.now() / 1000),
      public_id: publicId,
      type: deliveryType,
      allowed_formats: rules.formats,
      ...(rules.size ? { transformation: `c_limit,w_${rules.size},h_${rules.size},q_auto` } : {}),
    };
    const signature = cloudinary.utils.api_sign_request(params, apiSecret);
    const asset = await this.prisma.channelAsset.create({
      data: { channelId, uploaderId: userId, kind, publicId, resourceType: rules.resourceType, deliveryType },
    });
    return {
      assetId: asset.id,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${rules.resourceType}/upload`,
      fields: { ...params, signature, api_key: apiKey },
      maxBytes: rules.maxBytes,
    };
  }

  /** Подтверждение загрузки: размеры и формат берём у Cloudinary, а не у клиента. */
  async complete(assetId: string, userId: string) {
    this.credentials();
    const asset = await this.prisma.channelAsset.findUnique({ where: { id: assetId } });
    if (!asset || asset.uploaderId !== userId) throw new ForbiddenException('asset_forbidden');
    const rules = UPLOAD_KINDS[asset.kind as UploadKind];
    const info = (await cloudinary.api
      .resource(asset.publicId, {
        resource_type: asset.resourceType,
        type: asset.deliveryType,
        ...(asset.resourceType === 'video' ? { media_metadata: true } : {}),
      })
      .catch(() => null)) as { bytes?: number; format?: string; duration?: number; secure_url?: string } | null;
    if (!info?.secure_url) throw new BadRequestException('upload_not_found');
    if ((info.bytes ?? 0) > rules.maxBytes) {
      await this.destroy([asset]);
      throw new BadRequestException('file_too_large');
    }
    const ready = await this.prisma.channelAsset.update({
      where: { id: asset.id },
      data: {
        ready: true,
        bytes: info.bytes ?? 0,
        format: info.format ?? '',
        durationSec: Math.round(info.duration ?? 0),
        url: asset.deliveryType === 'upload' ? info.secure_url : '',
      },
    });
    return { assetId: ready.id, url: this.urlFor(ready, userId), durationSec: ready.durationSec };
  }

  /** Ссылка для клиента: открытый файл - CDN, закрытый - наш адрес с короткоживущим пропуском этого зрителя. */
  urlFor(asset: ChannelAsset, viewerId: string): string {
    if (asset.deliveryType === 'upload') return asset.url;
    const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SEC;
    const body = `${asset.id}.${viewerId}.${exp}`;
    return `/channels/media/${asset.id}?t=${Buffer.from(body).toString('base64url')}.${this.mac(body)}`;
  }

  /** Чей это пропуск; null - подделан или истёк. Доступ к самому файлу проверяется отдельно и заново. */
  viewerOf(assetId: string, token: string): string | null {
    const [data, mac] = token.split('.');
    if (!data || !mac) return null;
    const body = Buffer.from(data, 'base64url').toString();
    const expected = Buffer.from(this.mac(body));
    if (expected.length !== Buffer.byteLength(mac) || !timingSafeEqual(expected, Buffer.from(mac))) return null;
    const [id, viewer, exp] = body.split('.');
    return id === assetId && Number(exp) > Date.now() / 1000 ? viewer : null;
  }

  private mac(body: string) {
    const secret = this.config.get<string>('JWT_SECRET');
    if (!secret) throw new ServiceUnavailableException('media_unavailable');
    return createHmac('sha256', `${secret}:channel-media`).update(body).digest('base64url');
  }

  /** Адрес источника закрытого файла. Никогда не отдаётся клиенту. */
  originUrl(asset: ChannelAsset): string {
    this.credentials();
    return cloudinary.url(asset.publicId, {
      resource_type: asset.resourceType,
      type: asset.deliveryType,
      sign_url: true,
      secure: true,
      ...(asset.format ? { format: asset.format } : {}),
    });
  }

  /** Закрыть или открыть файлы (смена доступа публикации или приватности канала). */
  async setProtected(assetIds: string[], protectedFile: boolean) {
    const to: Delivery = protectedFile ? 'authenticated' : 'upload';
    const assets = await this.prisma.channelAsset.findMany({
      where: { id: { in: assetIds }, ready: true, deliveryType: { not: to } },
    });
    if (!assets.length) return;
    this.credentials();
    for (const a of assets) {
      const moved = (await cloudinary.uploader.rename(a.publicId, a.publicId, {
        resource_type: a.resourceType,
        type: a.deliveryType,
        to_type: to,
        invalidate: true,
      })) as { secure_url?: string };
      await this.prisma.channelAsset.update({
        where: { id: a.id },
        data: { deliveryType: to, url: to === 'upload' ? (moved.secure_url ?? '') : '' },
      });
    }
  }

  /** Удалить файлы в Cloudinary и записи о них. Ошибки Cloudinary только логируем. */
  async destroy(assets: ChannelAsset[]) {
    if (!assets.length) return;
    try {
      this.credentials();
      for (const a of assets) {
        await cloudinary.uploader.destroy(a.publicId, { resource_type: a.resourceType, type: a.deliveryType, invalidate: true });
      }
    } catch (e) {
      this.logger.warn(`destroy channel assets: ${String(e)}`);
    }
    await this.prisma.channelAsset.deleteMany({ where: { id: { in: assets.map((a) => a.id) } } });
  }

  private async dropStalePending(userId: string) {
    const stale = await this.prisma.channelAsset.findMany({
      where: { uploaderId: userId, ready: false, createdAt: { lt: new Date(Date.now() - PENDING_TTL_MS) } },
      take: 20,
    });
    await this.destroy(stale);
  }
}
