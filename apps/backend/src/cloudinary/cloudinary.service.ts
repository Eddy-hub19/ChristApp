import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly ready: boolean;

  constructor(private readonly config: ConfigService) {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')?.trim();

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
      this.ready = true;
    } else {
      this.ready = false;
      this.logger.warn(
        'Cloudinary disabled: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.',
      );
    }
  }

  isReady(): boolean {
    return this.ready;
  }

  async uploadChatVoice(buffer: Buffer): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/chat-voice',
          resource_type: 'auto',
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve(url);
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /**
   * Зображення в чат (папка `christapp/chat-images`): зменшується до 2048px по довгій стороні,
   * HEIC/HEIF перетворюється на JPEG. Повертає URL і фактичні розміри.
   */
  async uploadChatImage(
    buffer: Buffer,
    mime?: string,
  ): Promise<{ url: string; width?: number; height?: number }> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/chat-images',
          resource_type: 'image',
          ...(mime === 'image/heic' || mime === 'image/heif'
            ? { format: 'jpg' }
            : {}),
          transformation: [
            { width: 2048, height: 2048, crop: 'limit' },
            { quality: 'auto' },
          ],
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve({ url, width: result?.width, height: result?.height });
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /** Скриншот баг-репорта Kingdom (папка `christapp/kingdom-bugs`): без потери читаемости, до 1920 px. */
  async uploadBugImage(buffer: Buffer): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/kingdom-bugs',
          resource_type: 'image',
          transformation: [{ width: 1920, height: 1920, crop: 'limit' }],
        },
        (err, result) => {
          if (err || !result?.secure_url) {
            reject(err ?? new Error('Cloudinary returned no URL'));
            return;
          }
          resolve(result.secure_url);
        },
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /** Удаляет картинки из `christapp/kingdom-bugs` по URL. Ошибки не пробрасываются (best effort). */
  async destroyBugImages(urls: string[]): Promise<void> {
    if (!this.ready) return;
    for (const url of urls) {
      const m = /\/upload\/(?:v\d+\/)?(christapp\/kingdom-bugs\/[A-Za-z0-9_-]+)\.[A-Za-z0-9]+$/.exec(url);
      if (!m) continue;
      try {
        await cloudinary.uploader.destroy(m[1], { resource_type: 'image' });
      } catch (e) {
        this.logger.warn(`destroy ${m[1]}: ${String(e)}`);
      }
    }
  }

  /** Личный стикер (PNG с прозрачностью, до 512 px): отдельная папка, без «quality:auto», чтобы не портить альфу. */
  async uploadUserSticker(
    buffer: Buffer,
    userId: string,
  ): Promise<{ url: string; width: number; height: number }> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `christapp/user-stickers/${userId}`,
          resource_type: 'image',
          format: 'png',
          transformation: [{ width: 512, height: 512, crop: 'limit' }],
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve({
            url,
            width: result?.width ?? 0,
            height: result?.height ?? 0,
          });
        },
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /**
   * Видеозаметка в чат (папка `christapp/chat-video-notes`). Клиент уже пишет кадр 480x480,
   * поэтому синхронного перекодирования нет: загрузка возвращается сразу.
   * webm (Chrome/Android) не играет на iOS: для него в фоне (eager_async) готовится mp4/h264,
   * и в чат уходит ссылка на него. mp4 (Safari) отдаётся как есть.
   */
  async uploadVideoNote(buffer: Buffer, mime?: string): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    const needsMp4 = !mime?.includes('mp4') && !mime?.includes('quicktime');
    const mp4Transformation = [{ video_codec: 'h264', audio_codec: 'aac' }];

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/chat-video-notes',
          resource_type: 'video',
          ...(needsMp4
            ? {
                eager: [{ format: 'mp4', transformation: mp4Transformation }],
                eager_async: true,
              }
            : {}),
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          if (!needsMp4) {
            resolve(url);
            return;
          }
          resolve(
            cloudinary.url(result.public_id, {
              resource_type: 'video',
              type: 'upload',
              secure: true,
              version: result.version,
              format: 'mp4',
              transformation: mp4Transformation,
            }),
          );
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /** Документи/аудіо-файли в чат (папка `christapp/chat-files`). */
  async uploadChatFile(
    buffer: Buffer,
    originalFilename?: string,
  ): Promise<{ url: string; bytes?: number }> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/chat-files',
          resource_type: 'raw',
          use_filename: true,
          unique_filename: true,
          filename_override: originalFilename,
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve({ url, bytes: result?.bytes });
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /** Трек «Christ Radio» (папка `christapp/radio`): аудио в Cloudinary живёт как `video`, так CDN отдаёт его с Range (нужна перемотка к позиции эфира). */
  async uploadRadioAudio(buffer: Buffer, originalFilename?: string): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/radio',
          resource_type: 'video',
          use_filename: true,
          unique_filename: true,
          filename_override: originalFilename,
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve(url);
        },
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /**
   * Трек, скачанный из плейлиста (папка `christapp/music-import`), из локального файла.
   * Как и у радио, аудио живёт как `video` (Range для перемотки). public_id детерминирован: повторная загрузка того же видео перезапишет файл.
   */
  async uploadImportedAudioFile(filePath: string, videoId: string): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'christapp/music-import',
      public_id: `yt-${videoId}`,
      resource_type: 'video',
      overwrite: true,
      unique_filename: false,
      timeout: 120_000,
    });
    if (!result?.secure_url) throw new Error('Cloudinary returned no URL');
    return result.secure_url;
  }

  /** Обложка трека «Christ Radio» (папка `christapp/radio-covers`): не больше 800px по длинной стороне. */
  async uploadRadioCover(buffer: Buffer): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/radio-covers',
          resource_type: 'image',
          transformation: [{ width: 800, height: 800, crop: 'limit' }, { quality: 'auto' }],
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve(url);
        },
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /**
   * Аватар: один ресурс на користувача (public_id = userId), перезапис при новому завантаженні.
   * У БД зберігається лише secure_url.
   */
  async uploadUserAvatar(buffer: Buffer, userId: string): Promise<string> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/avatars',
          public_id: userId,
          overwrite: true,
          resource_type: 'image',
          transformation: [{ width: 1024, height: 1024, crop: 'limit' }],
        },
        (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          const url = result?.secure_url;
          if (!url) {
            reject(new Error('Cloudinary returned no URL'));
            return;
          }
          resolve(url);
        },
      );

      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /**
   * Своя картинка для «Пазлів» (папка `christapp/puzzles-user`): WebP, не більше 1200 px по довгій стороні.
   * Повертає URL, public_id (для видалення) і фактичні розміри.
   */
  async uploadPuzzleImage(
    buffer: Buffer,
  ): Promise<{ url: string; publicId: string; width: number; height: number }> {
    if (!this.ready) {
      throw new Error('Cloudinary is not configured');
    }
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'christapp/puzzles-user',
          resource_type: 'image',
          format: 'webp',
          transformation: [{ width: 1200, height: 1200, crop: 'limit' }],
        },
        (err, result) => {
          if (err || !result?.secure_url || !result.width || !result.height) {
            reject(err ?? new Error('Cloudinary returned no URL'));
            return;
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
          });
        },
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  /** Видалити файл за public_id; помилки лише логуємо (запис у БД уже прибрано). */
  async destroyImage(publicId: string): Promise<void> {
    if (!this.ready) return;
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (err) {
      this.logger.warn(`Cloudinary destroy failed for ${publicId}: ${String(err)}`);
    }
  }

  /**
   * Удалить файл по его secure_url (только из наших папок `christapp/`). Тип ресурса и public_id берутся из URL;
   * для `video` и `image` расширение не входит в public_id, для `raw` входит. Ошибки только логируем.
   */
  async destroyByUrl(url: string | null | undefined): Promise<void> {
    if (!this.ready || !url) return;
    const m = /\/(image|video|raw)\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(christapp\/[^?#]+)$/.exec(url);
    if (!m) return;
    const resourceType = m[1] as 'image' | 'video' | 'raw';
    let publicId = decodeURIComponent(m[2]);
    if (resourceType !== 'raw') publicId = publicId.replace(/\.[^./]+$/, '');
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true });
    } catch (err) {
      this.logger.warn(`Cloudinary destroy failed for ${publicId}: ${String(err)}`);
    }
  }

  /**
   * Какие из `urls` (аудио `christapp/...`, тип video) уже удалены в Cloudinary (например, руками в Media Library).
   * Спрашиваем Admin API пачками; при любой ошибке возвращаем пусто - удалять по сомнению нельзя.
   */
  async findMissingVideoUrls(urls: string[]): Promise<Set<string>> {
    const missing = new Set<string>();
    if (!this.ready) return missing;
    const byId = new Map<string, string>();
    for (const url of urls) {
      const m = /\/video\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(christapp\/[^?#]+)$/.exec(url);
      if (m) byId.set(decodeURIComponent(m[1]).replace(/\.[^./]+$/, ''), url);
    }
    const ids = [...byId.keys()];
    try {
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        const res = (await cloudinary.api.resources_by_ids(chunk, { resource_type: 'video' })) as {
          resources?: { public_id: string }[];
        };
        if (!Array.isArray(res?.resources)) return new Set();
        const found = new Set(res.resources.map((r) => r.public_id));
        for (const id of chunk) if (!found.has(id)) missing.add(byId.get(id)!);
      }
    } catch (err) {
      this.logger.warn(`Cloudinary existence check failed: ${String(err)}`);
      return new Set();
    }
    return missing;
  }
}
