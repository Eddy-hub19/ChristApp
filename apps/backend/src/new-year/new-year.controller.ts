import { Body, Controller, Get, Param, Patch, Post, Put, Query, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { NewYearService } from './new-year.service';

type Json = Record<string, unknown>;

function me(req: Request) {
  const id = (req.user as { id?: string } | undefined)?.id;
  if (!id) throw new UnauthorizedException();
  return id;
}

@Controller('new-year')
@UseGuards(JwtAuthGuard)
export class NewYearController {
  constructor(private readonly events: NewYearService) {}

  @Get()
  state(@Req() req: Request) {
    return this.events.state(me(req));
  }

  @Get('tree')
  tree() {
    return this.events.tree();
  }

  @Get('items/:id')
  item(@Req() req: Request, @Param('id') id: string) {
    return this.events.item(me(req), id);
  }

  @Put('items')
  place(@Req() req: Request, @Body() body: Json) {
    return this.events.place(me(req), body);
  }

  @Patch('me')
  update(@Req() req: Request, @Body() body: Json) {
    return this.events.updateMe(me(req), body);
  }

  @Get('wishes')
  wishes(@Req() req: Request, @Query('cursor') cursor?: string) {
    return this.events.wishes(me(req), cursor);
  }

  @Post('wishes/:id/report')
  report(@Req() req: Request, @Param('id') id: string) {
    return this.events.report(me(req), id);
  }
}
