import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { errorCollector } from 'src/observability/error-collector';
import { AdminGuard } from './admin.guard';
import { RequirePermission } from './access/require-permission.decorator';
import { ErrorEventsService, type ErrorQuery } from './error-events.service';
import { maskRoute } from './error-log';

@Controller('admin/errors')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminErrorsController {
  constructor(private readonly errors: ErrorEventsService) {}

  @RequirePermission('system.view')
  @Get()
  list(@Query() q: ErrorQuery) {
    return this.errors.list(q);
  }

  @RequirePermission('system.view')
  @Get('export')
  export(@Query() q: ErrorQuery) {
    return this.errors.export(q);
  }

  @RequirePermission('system.view')
  @Get(':id')
  async detail(@Param('id') id: string) {
    const row = await this.errors.detail(id);
    if (!row) throw new NotFoundException('error_not_found');
    return row;
  }
}

/** Счётчик на адрес и общий: приём открыт без входа (ошибки бывают и на экране входа). */
export class ClientErrorBudget {
  private windowStart = 0;
  private total = 0;
  private perIp = new Map<string, number>();

  allow(ip: string, now = Date.now()): boolean {
    if (now - this.windowStart >= 60_000) {
      this.windowStart = now;
      this.total = 0;
      this.perIp.clear();
    }
    const n = (this.perIp.get(ip) ?? 0) + 1;
    if (this.total >= 200 || n > 20) return false;
    this.total++;
    this.perIp.set(ip, n);
    return true;
  }
}

@Controller('client-errors')
export class ClientErrorsController {
  private readonly budget = new ClientErrorBudget();

  /** Ошибка из браузера. Тело разбирается вручную и обрезается; лишнее молча отбрасывается. */
  @Post()
  @HttpCode(204)
  report(@Req() req: Request, @Body() body: Record<string, unknown>) {
    if (!this.budget.allow(req.ip ?? '?')) return;
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const message = text(body?.message, 1000);
    if (!message) return;
    const path = text(body?.path, 200);
    errorCollector.capture({ source: 'web', level: 'ERROR', message, stack: text(body?.stack, 4000), context: path ? maskRoute('GET', path) : null });
  }
}
