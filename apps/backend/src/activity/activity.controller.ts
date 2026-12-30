import { Body, Controller, Get, HttpCode, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { ActivityService } from './activity.service';

type Authed = { user?: { id?: string } };

@UseGuards(JwtAuthGuard)
@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get('frequent')
  frequent(@Req() req: Authed) {
    return this.activity.frequent(userIdOf(req));
  }

  @Post('visit')
  @HttpCode(204)
  async visit(@Req() req: Authed, @Body() body: { feature?: unknown }) {
    await this.activity.recordVisit(userIdOf(req), body?.feature);
  }
}

function userIdOf(req: Authed) {
  if (!req.user?.id) throw new UnauthorizedException();
  return req.user.id;
}
