import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminAccessService, type Actor } from './admin-access.service';

/** Роль и разрешения текущего пользователя. Доступно любому вошедшему: не сотрудник получает role = null. */
@Controller('admin-access')
@UseGuards(JwtAuthGuard)
export class AdminAccessController {
  constructor(private readonly access: AdminAccessService) {}

  @Get('me')
  me(@Req() req: Request) {
    return this.access.me(req.user as Actor);
  }
}
