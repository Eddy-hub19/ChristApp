import { BadRequestException, Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt.guard';
import { OnboardingService } from './onboarding.service';
import { type OnboardingAction } from './onboarding.logic';

const TYPES = new Set(['position', 'update_position', 'updates_seen', 'welcome_done', 'skip', 'tour_step', 'tour_done', 'hint_seen', 'legacy_offer_shown', 'replay', 'hints_reset']);

@Controller('onboarding')
@UseGuards(JwtAuthGuard)
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  private uid(req: Request) {
    return (req.user as { id: string }).id;
  }

  @Get()
  get(@Req() req: Request) {
    return this.onboarding.get(this.uid(req));
  }

  @Patch()
  act(@Req() req: Request, @Body() body: { type?: unknown; version?: unknown; step?: unknown; id?: unknown }) {
    if (typeof body?.type !== 'string' || !TYPES.has(body.type)) throw new BadRequestException({ code: 'invalid_action' });
    return this.onboarding.act(this.uid(req), body as OnboardingAction);
  }

  @Post('claim-reward')
  claim(@Req() req: Request) {
    return this.onboarding.claimReward(this.uid(req));
  }
}
