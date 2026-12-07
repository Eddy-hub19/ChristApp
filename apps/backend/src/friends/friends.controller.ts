import { Controller, Delete, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { FriendsService } from './friends.service';

type AuthedReq = { user: { id: string } };

@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friends: FriendsService) {}

  /** Мои друзья и заявки (входящие / исходящие). */
  @Get()
  list(@Req() req: AuthedReq) {
    return this.friends.list(req.user.id);
  }

  /** Отношение к конкретному человеку: none | friends | outgoing | incoming. */
  @Get('relation/:userId')
  async relation(@Param('userId') userId: string, @Req() req: AuthedReq) {
    return { relation: await this.friends.relation(req.user.id, userId) };
  }

  /** Добавить в друзья (или принять встречную заявку). */
  @Post(':userId')
  @HttpCode(200)
  async request(@Param('userId') userId: string, @Req() req: AuthedReq) {
    return { relation: await this.friends.request(req.user.id, userId) };
  }

  @Post(':userId/accept')
  @HttpCode(200)
  async accept(@Param('userId') userId: string, @Req() req: AuthedReq) {
    return { relation: await this.friends.accept(req.user.id, userId) };
  }

  /** Отменить заявку / отклонить / удалить из друзей. */
  @Delete(':userId')
  async remove(@Param('userId') userId: string, @Req() req: AuthedReq) {
    return { relation: await this.friends.remove(req.user.id, userId) };
  }
}
