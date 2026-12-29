import { RequirePermission } from 'src/admin/access/require-permission.decorator';
import { AdminAuditInterceptor } from 'src/admin/admin-audit.interceptor';
import { BadRequestException, Controller, Delete, Get, NotFoundException, Param, ParseIntPipe, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { AdminGuard } from 'src/admin/admin.guard';
import { BethlehemGateway } from './bethlehem.gateway';
import { BethlehemService } from './bethlehem.service';

/** Модерация даров «Вифлеема»: список, скрыть/показать, убрать записку, удалить. Только админ. */
@Controller('admin/bethlehem/gifts')
@UseGuards(JwtAuthGuard, AdminGuard)
@UseInterceptors(AdminAuditInterceptor)
@RequirePermission('games.manage')
export class BethlehemAdminController {
  constructor(
    private readonly service: BethlehemService,
    private readonly gateway: BethlehemGateway,
  ) {}

  @Get()
  async list(@Query('limit') limit?: string) {
    const n = Number(limit);
    return { gifts: await this.service.adminList(Number.isFinite(n) && n > 0 ? n : 200), stats: this.service.stats() };
  }

  @Post(':id/hide')
  async hide(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.service.setHidden(id, true))) throw new NotFoundException();
    this.gateway.announceHidden(id);
    return { ok: true };
  }

  @Post(':id/show')
  async show(@Param('id', ParseIntPipe) id: number) {
    const g = await this.service.setHidden(id, false);
    if (!g) throw new NotFoundException();
    this.gateway.announceShown(g);
    return { ok: true };
  }

  @Post(':id/clear-note')
  async clearNote(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.service.clearNote(id))) throw new BadRequestException('not_found');
    return { ok: true };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (!(await this.service.remove(id))) throw new NotFoundException();
    this.gateway.announceHidden(id);
    return { ok: true };
  }
}
