import type { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, Response } from 'express';
import { flags, type Section } from './flag-registry';

const HTTP_SECTIONS: Array<[prefix: string, section: Section]> = [
  ['/api/radio', 'radio'],
  ['/watch-rooms', 'cinema'],
  ['/flock', 'flock'],
  ['/kingdom', 'kingdom'],
];
export const NAMESPACE_SECTIONS: Record<string, Section> = { '/radio': 'radio', '/flock': 'flock', '/kingdom': 'kingdom', '/bethlehem': 'bethlehem' };

/** Что доступно во время обслуживания всем: вход, проверка здоровья, статус приложения и сама админка (у неё своя защита). */
const ALWAYS_OPEN = /^\/(health|app-status|auth\/|login|logout|admin|client-errors)/;

export const userIdFromToken = (jwt: JwtService, raw: unknown): string | undefined => {
  const token = typeof raw === 'string' ? raw.replace(/^Bearer\s+/i, '').trim() : '';
  if (!token) return undefined;
  try {
    return (jwt.verify(token) as { sub?: string }).sub;
  } catch {
    return undefined;
  }
};

/** Единая проверка обслуживания и закрытых разделов для HTTP. */
export function flagGate(jwt: JwtService) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'OPTIONS') return next();
    const path = req.path;
    const open = ALWAYS_OPEN.test(path);
    const section = HTTP_SECTIONS.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1];
    if (open && !section) return next();
    const maintenance = flags.maintenance().on;
    if (!maintenance && !section) return next();
    const userId = userIdFromToken(jwt, req.headers.authorization);
    if (maintenance && !open && flags.blockedByMaintenance(userId)) {
      res.status(503).json({ statusCode: 503, code: 'MAINTENANCE', message: 'maintenance' });
      return;
    }
    if (section && !flags.sectionOpen(section, userId)) {
      res.status(403).json({ statusCode: 403, code: 'SECTION_DISABLED', message: 'section_disabled' });
      return;
    }
    next();
  };
}
