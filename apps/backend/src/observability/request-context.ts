import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

type Store = { requestId: string; req: { user?: unknown; method?: string; originalUrl?: string } };

const storage = new AsyncLocalStorage<Store>();

export const currentRequest = () => storage.getStore();

export const currentUserId = (): string | undefined => (storage.getStore()?.req.user as { id?: string } | undefined)?.id;

/** Номер запроса: по нему ошибку из журнала можно связать с конкретным обращением (заголовок X-Request-Id в ответе). */
export function requestContext(req: Request, res: Response, next: NextFunction) {
  const given = req.headers['x-request-id'];
  const requestId = typeof given === 'string' && /^[\w-]{8,64}$/.test(given) ? given : randomUUID();
  res.setHeader('X-Request-Id', requestId);
  storage.run({ requestId, req }, next);
}
