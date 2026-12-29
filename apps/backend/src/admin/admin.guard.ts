import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminAccessService, type Actor } from './access/admin-access.service';
import { roleAllows, type AdminRole, type Permission } from './access/permissions';
import { PERMISSION_KEY } from './access/require-permission.decorator';
import { RateLimiter } from './admin-rate-limit';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Доступ к админским эндпоинтам по роли: разрешение берётся из @RequirePermission (метод важнее класса).
 * Без пометки пускает только Super Admin. Отказы пишутся в журнал безопасности, изменяющие запросы ограничены по частоте.
 * CSRF не применим: авторизация только по заголовку Authorization, не по cookie.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  private readonly writes = new RateLimiter(120, 60_000);

  constructor(
    private readonly reflector: Reflector,
    private readonly access: AdminAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ method: string; originalUrl?: string; url?: string; user?: Actor; adminRole?: AdminRole }>();
    const permission = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    const role = await this.access.roleOf(req.user);
    const allowed = permission ? roleAllows(role, permission) : role === 'super_admin';
    if (!allowed) {
      const action = `${context.getClass().name.replace(/Controller$/, '')}.${context.getHandler().name}`;
      this.access.recordDenied(req.user, { method: req.method, path: req.originalUrl ?? req.url ?? '', action, permission });
      throw new ForbiddenException('Admin only');
    }
    req.adminRole = role as AdminRole;
    if (!SAFE_METHODS.has(req.method)) this.writes.check(req.user?.id ?? 'unknown');
    return true;
  }
}
