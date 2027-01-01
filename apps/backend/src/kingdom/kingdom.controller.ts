import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { SECRET } from './kingdom.config';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { NUM_SKINS, isLobbyHiddenSkin, isPaidSkin, isSelectableSkin } from 'src/flock/flock.config';
import { adminCan } from 'src/admin/access/role-registry';
import { KingdomEconomyService } from './economy/economy';
import { KingdomShopService, VIP_SKINS, needsUnlock } from './kingdom.shop';
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, achievementKey } from './kingdom.achievements';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { PrismaService } from 'src/prisma/prisma.service';
import type { OpResult } from './kingdom.manager';
import { KingdomGateway } from './kingdom.gateway';
import { PrismaKingdomStore } from './kingdom.store';
import { KingdomTesterService } from './kingdom.tester';
import { SCENARIO_EVENTS, scenarioLast } from './kingdom.scenario';

const CODE_RE = /^[A-Z2-9]{6}$/;

/** Цена, которую игрок видел на кнопке (необязательна). */
const expected = (b: { price?: unknown } | undefined) => (typeof b?.price === 'number' ? b.price : undefined);

@Controller('kingdom')
@UseGuards(JwtAuthGuard)
export class KingdomController {
  constructor(
    private readonly store: PrismaKingdomStore,
    private readonly prisma: PrismaService,
    private readonly gateway: KingdomGateway,
    private readonly rubies: FlockRubiesService,
    private readonly shop: KingdomShopService,
    private readonly economy: KingdomEconomyService,
    private readonly tester: KingdomTesterService,
  ) {}

  private uid(req: Request) {
    return (req.user as { id: string }).id;
  }

  private code(raw: string) {
    const c = (raw ?? '').toUpperCase();
    if (!CODE_RE.test(c)) throw new NotFoundException('kingdom not found');
    return c;
  }

  /** Результат операции менеджера -> HTTP: нет королевства 404, чужое 403. */
  private out(r: OpResult) {
    if (r.ok) return { status: r.status };
    if (r.error === 'notfound') throw new NotFoundException('kingdom not found');
    throw new ForbiddenException('forbidden');
  }

  /** Лобби: все королевства игрока с главой, режимом, напарником и ожидающими запросами. Ничего не создаёт и не начисляет. */
  @Get('list')
  list(@Req() req: Request) {
    return this.gateway.manager.list(this.uid(req));
  }

  /** Карточка приглашения в чате: название и занято ли второе место. Только читает; код из приглашения и есть право это видеть. */
  @Get('invite/:code')
  async invite(@Req() req: Request, @Param('code') code: string) {
    const userId = this.uid(req);
    const row = await this.store.find(this.code(code));
    if (!row) throw new NotFoundException('kingdom not found');
    const role = row.ownerId === userId ? 'owner' : row.guestId === userId ? 'guest' : null;
    return { name: row.name, role, accepted: !!row.guestId, solo: row.mode === 'solo' };
  }

  /** Режим тестировщика: есть ли доступ и свои тестовые королевства (отдельно от обычных). */
  @Get('tester')
  async testerState(@Req() req: Request) {
    const userId = this.uid(req);
    if (!(await this.tester.allowed(userId))) return { tester: false };
    const list = await this.gateway.testManager.list(userId);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    return { tester: true, limit: list.limit, rooms: list.rooms.map(({ map: _map, ...r }) => r), last: scenarioLast(), events: Object.keys(SCENARIO_EVENTS) };
  }

  @Post('tester/:code/delete')
  async testerRemove(@Req() req: Request, @Param('code') code: string) {
    const userId = this.uid(req);
    if (!(await this.tester.allowed(userId))) throw new ForbiddenException('forbidden');
    const c = this.code(code);
    // тестовое королевство удаляет любой из участников сразу, без согласия
    const r = await this.gateway.testManager.requestRemove(userId, c, 'delete', true);
    if (r.ok) this.tester.forget(c);
    return this.out(r);
  }

  /** Последнее королевство (совместимость). */
  @Get('mine')
  async mine(@Req() req: Request) {
    const userId = this.uid(req);
    const row = await this.store.findForUser(userId);
    if (!row) return { room: null };
    const partnerId = row.ownerId === userId ? row.guestId : row.ownerId;
    const partner = partnerId
      ? await this.prisma.user.findUnique({ where: { id: partnerId }, select: { username: true, nickname: true } })
      : null;
    return {
      room: {
        code: row.id,
        owner: row.ownerId === userId,
        chapter: row.chapter,
        partner: partner ? (partner.nickname ?? partner.username) : null,
        name: row.name,
        mode: row.mode,
      },
    };
  }

  /** Доступные облики (бесплатные + купленные в «Отаре») и выбранный. Не трогает экономику «Отары». */
  @Get('skins')
  async skins(@Req() req: Request) {
    const userId = this.uid(req);
    const [ownedSkins, isVip, selected] = await Promise.all([
      this.rubies.ownedSkins(userId),
      this.shop.isVip(userId),
      this.rubies.storedSkinOf(userId),
    ]);
    const owned = new Set(ownedSkins);
    const perks = await this.shop.perks(userId);
    const unlocked = new Set(perks.unlockedSkins);
    const skins: number[] = [];
    for (let i = 0; i < NUM_SKINS; i++) {
      if (!isSelectableSkin(i) || isLobbyHiddenSkin(i)) continue;
      if (!isPaidSkin(i) || (needsUnlock(i) ? unlocked.has(i) : owned.has(i))) skins.push(i);
    }
    if (isVip) skins.push(...VIP_SKINS);
    if (await this.shop.ownsDiamondSkin(userId)) skins.push(SECRET.skin);
    skins.push(...perks.oceanSkins);
    return { skins, selected: skins.includes(selected) ? selected : 0 };
  }

  @Post('skins')
  async selectSkin(@Req() req: Request, @Body() body: { skin?: unknown }) {
    const userId = this.uid(req);
    const skin = body?.skin;
    if (typeof skin !== 'number' || !(await this.shop.canUseSkin(userId, skin))) {
      throw new BadRequestException('invalid_skin');
    }
    await this.rubies.rememberSelectedSkin(userId, skin);
    return { selected: skin };
  }

  /** Магазин королевства: баланс, уровень скорости, телосложения, скины (платные - как в «Отаре»), VIP-скины при isVip. */
  @Get('shop')
  shopState(@Req() req: Request) {
    return this.shop.state(this.uid(req));
  }

  @Post('shop/speed')
  buySpeed(@Req() req: Request, @Body() b: { price?: unknown }) {
    return this.shop.buySpeed(this.uid(req), expected(b));
  }

  @Post('shop/fun')
  buyFun(@Req() req: Request, @Body() b: { id?: unknown; price?: unknown }) {
    return this.shop.buyFun(this.uid(req), b?.id, expected(b));
  }

  @Post('shop/wear')
  wear(@Req() req: Request, @Body() b: { wear?: unknown }) {
    return this.shop.setWear(this.uid(req), b?.wear);
  }

  @Post('shop/parrot')
  buyParrot(@Req() req: Request, @Body() b: { price?: unknown }) {
    return this.shop.buyParrot(this.uid(req), expected(b));
  }

  @Post('shop/wings')
  buyWings(@Req() req: Request, @Body() b: { price?: unknown }) {
    return this.shop.buyWings(this.uid(req), expected(b));
  }

  @Post('shop/body')
  async buyBody(@Req() req: Request, @Body() b: { body?: unknown; select?: unknown; price?: unknown }) {
    const body = Number(b?.body);
    if (!Number.isInteger(body)) throw new BadRequestException('body required');
    return b?.select === true ? this.shop.selectBody(this.uid(req), body) : this.shop.buyBody(this.uid(req), body, expected(b));
  }

  @Post('shop/ocean')
  buyOcean(@Req() req: Request, @Body() b: { skin?: unknown; price?: unknown }) {
    return this.shop.buyOceanSkin(this.uid(req), Number(b?.skin), expected(b));
  }

  /** Скин, общий с «Отарой»: покупка по цене королевства или доплата за разблокировку. */
  @Post('shop/skin')
  async buySkin(@Req() req: Request, @Body() b: { skin?: unknown; price?: unknown }) {
    const skin = Number(b?.skin);
    if (!Number.isInteger(skin)) throw new BadRequestException('skin required');
    return this.shop.buySkin(this.uid(req), skin, expected(b));
  }

  /** Постоянная коллекция достижений игрока. */
  @Get('achievements')
  async achievements(@Req() req: Request) {
    const have = new Set(await this.rubies.kingdomKeys(this.uid(req), 'ach:'));
    return { achievements: ACHIEVEMENT_IDS.map((id) => ({ id, rubies: ACHIEVEMENTS[id], unlocked: have.has(achievementKey(id)) })) };
  }

  /** Действующие награды за подглавы: клиент их не хранит. */
  @Get('rewards')
  async rewards() {
    const prices = await this.economy.load();
    return { rewards: prices.rewards(), secret: prices.get('reward:secret'), total: prices.rewardTotal() };
  }

  @Patch(':code')
  async rename(@Req() req: Request, @Param('code') code: string, @Body() body: { name?: unknown }) {
    if (typeof body?.name !== 'string') throw new BadRequestException('name required');
    return this.out(await this.gateway.manager.rename(this.uid(req), this.code(code), body.name));
  }

  @Post(':code/delete')
  async remove(@Req() req: Request, @Param('code') code: string) {
    return this.out(await this.gateway.manager.requestRemove(this.uid(req), this.code(code), 'delete', adminCan(this.uid(req), 'games.manage')));
  }

  @Post(':code/reset')
  async reset(@Req() req: Request, @Param('code') code: string) {
    return this.out(await this.gateway.manager.requestRemove(this.uid(req), this.code(code), 'reset'));
  }

  @Post(':code/cancel')
  async cancel(@Req() req: Request, @Param('code') code: string) {
    return this.out(await this.gateway.manager.cancelPending(this.uid(req), this.code(code)));
  }

  @Post(':code/leave')
  async leave(@Req() req: Request, @Param('code') code: string) {
    return this.out(await this.gateway.manager.leaveKingdom(this.uid(req), this.code(code)));
  }
}
