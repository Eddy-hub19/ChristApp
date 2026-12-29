import './load-env';
import { JwtService } from '@nestjs/jwt';
import { RestrictionIoAdapter } from './restrictions/restriction-io.adapter';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import { AppModule } from './app.module';
import { CaptureLogger, captureConsole } from './observability/capture-logger';
import { requestContext } from './observability/request-context';
import { httpMetrics } from './observability/http-metrics';
import { flagGate } from './flags/flag-gate';

/**
 * З credentials: true не можна віддавати Access-Control-Allow-Origin: * — браузер блокує
 * запит (у консолі часто видно лише «Failed to fetch» на register/login).
 */
function parseAllowedCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (raw && raw !== '*') {
    return raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (process.env.NODE_ENV !== 'production') {
    return [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://[::1]:3000',
    ];
  }
  const front = process.env.FRONTEND_URL?.trim();
  if (front) {
    return [front.replace(/\/+$/, '')];
  }
  console.warn(
    '[CORS] В production задайте CORS_ORIGIN (точный origin фронта, через запятую) или FRONTEND_URL. Иначе кросс-доменные запросы с cookies не пройдут.',
  );
  return ['http://localhost:3000'];
}

/** У dev: дозволити фронт по LAN (http://192.168.x.x:3000 тощо), щоб не перелічувати IP у CORS_ORIGIN. */
function isPrivateLanHttpOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return false;
    }
    const host = u.hostname;
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (!m) {
      return false;
    }
    const oct = [1, 2, 3, 4].map((i) => Number(m[i]));
    if (oct.some((n) => !Number.isInteger(n) || n > 255)) {
      return false;
    }
    const [a, b] = oct;
    if (a === 10) {
      return true;
    }
    if (a === 172 && b >= 16 && b <= 31) {
      return true;
    }
    if (a === 192 && b === 168) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function bootstrap() {
  captureConsole();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: new CaptureLogger() });
  app.use(requestContext);
  app.use(httpMetrics.middleware);
  app.useWebSocketAdapter(new RestrictionIoAdapter(app, app.get(JwtService, { strict: false })));

  // за балансировщиком Render: req.ip - адрес клиента, а не прокси
  app.set('trust proxy', 1);
  // gzip/br для JSON (история чата, списки): без сжатия 250 сообщений шли как есть
  app.use(compression());
  app.use(cookieParser());
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  const corsOrigins = parseAllowedCorsOrigins();
  const allowLanOriginsInDev = process.env.NODE_ENV !== 'production';

  app.enableCors({
    origin: (requestOrigin, callback) => {
      if (!requestOrigin) {
        callback(null, true);
        return;
      }
      if (corsOrigins.includes(requestOrigin)) {
        callback(null, true);
        return;
      }
      if (allowLanOriginsInDev && isPrivateLanHttpOrigin(requestOrigin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });
  app.use(flagGate(app.get(JwtService, { strict: false })));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // SIGTERM/SIGINT (docker stop): викликає onModuleDestroy — Kingdom зберігає кімнати, lastSeen скидається,
  // потім закривається пул БД. Без цього Node просто виходив і до 60 с прогресу Kingdom губилось.
  app.enableShutdownHooks();

  const port = process.env.PORT ? parseInt(process.env.PORT) : 3001;
  await app.listen(port, '0.0.0.0');
}
bootstrap();
