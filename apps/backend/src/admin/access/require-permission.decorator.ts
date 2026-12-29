import { SetMetadata } from '@nestjs/common';
import type { Permission } from './permissions';

export const PERMISSION_KEY = 'admin:permission';

/** Разрешение эндпоинта (или всего контроллера). Без пометки AdminGuard пускает только Super Admin. */
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission);
