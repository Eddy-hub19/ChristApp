import { RequirePermission } from './access/require-permission.decorator';
import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { isBugStatus } from 'src/kingdom/kingdom.bugs';
import { KingdomBugsService } from 'src/kingdom/kingdom.bugs.service';
import { ChatGateway } from 'src/chat/chat.gateway';
import { AdminAuditInterceptor } from './admin-audit.interceptor';
import { AdminGuard } from './admin.guard';

const PAGE = 20;

/** «Баги Kingdom»: просмотр, статус, удаление. Только администратор. */
@Controller('admin/kingdom-bugs')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
export class AdminKingdomBugsController {
  constructor(
    private readonly bugs: KingdomBugsService,
    private readonly chat: ChatGateway,
  ) {}

  @RequirePermission('games.view')
  @Get()
  async list(@Query('status') status?: string, @Query('chapter') chapter?: string, @Query('page') page?: string) {
    const ch = Number.parseInt(chapter ?? '', 10);
    const pg = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
    const r = await this.bugs.list({
      status: isBugStatus(status) ? status : undefined,
      chapter: Number.isInteger(ch) && ch > 0 && ch < 100 ? ch : undefined,
      skip: (pg - 1) * PAGE,
      take: PAGE,
    });
    return { items: r.items, total: r.total, page: pg, pageSize: PAGE };
  }

  @RequirePermission('games.view')
  @Get('new-count')
  async newCount() {
    return { count: await this.bugs.countNew() };
  }

  @RequirePermission('games.manage')
  @Patch(':id')
  async setStatus(@Param('id') id: string, @Body() body: { status?: unknown }) {
    if (!isBugStatus(body?.status)) throw new BadRequestException('bad status');
    if (!(await this.bugs.setStatus(id, body.status))) throw new NotFoundException();
    // автору - сигнал по уже существующему WebSocket (личный канал), чтобы счётчик и список обновились сразу
    const owner = await this.bugs.ownerOf(id);
    if (owner) this.chat.notifyKingdomBugFeedback(owner);
    return { ok: true };
  }

  @RequirePermission('games.manage')
  @Delete(':id')
  async remove(@Param('id') id: string) {
    if (!(await this.bugs.remove(id))) throw new NotFoundException();
    return { ok: true };
  }
}
