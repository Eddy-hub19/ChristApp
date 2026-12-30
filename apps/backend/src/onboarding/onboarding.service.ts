import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { FlockRubiesService } from 'src/flock/flock.rubies.service';
import { ONBOARDING_CONFIG } from './onboarding.config';
import { onboardingFlags, pendingUpdates, planAction, type OnboardingAction, type OnboardingRow } from './onboarding.logic';

const SELECT = {
  kind: true,
  welcomeDoneAt: true,
  skippedAt: true,
  tourStep: true,
  updateStep: true,
  updateVersion: true,
  tourDoneAt: true,
  hintsSeen: true,
  version: true,
  rewardClaimedAt: true,
  legacyOfferAt: true,
  hintsOnAt: true,
} as const;

export function onboardingView(row: OnboardingRow) {
  return {
    state: {
      kind: row.kind,
      welcomeDone: row.welcomeDoneAt !== null,
      skipped: row.skippedAt !== null,
      tourStep: row.tourStep,
      updateStep: row.updateVersion === ONBOARDING_CONFIG.tutorialVersion ? row.updateStep ?? 0 : 0,
      tourDone: row.tourDoneAt !== null,
      hintsSeen: row.hintsSeen,
      version: row.version,
      rewardClaimed: row.rewardClaimedAt !== null,
    },
    flags: onboardingFlags(row),
    config: {
      rewardRubies: ONBOARDING_CONFIG.rewardRubies,
      tutorialVersion: ONBOARDING_CONFIG.tutorialVersion,
      tourSteps: ONBOARDING_CONFIG.tourSteps,
      updates: pendingUpdates(row),
    },
  };
}

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rubies: FlockRubiesService,
  ) {}

  /** Строка прогресса; у пользователя, зарегистрированного после выхода онбординга, создаётся как 'new' (параллельные запросы безопасны). */
  private async row(userId: string): Promise<OnboardingRow> {
    const found = await this.prisma.onboardingState.findUnique({ where: { userId }, select: SELECT });
    if (found) return found;
    await this.prisma.onboardingState.createMany({ data: [{ userId, kind: 'new' }], skipDuplicates: true });
    return this.prisma.onboardingState.findUniqueOrThrow({ where: { userId }, select: SELECT });
  }

  async get(userId: string) {
    return onboardingView(await this.row(userId));
  }

  async act(userId: string, action: OnboardingAction) {
    const row = await this.row(userId);
    const patch = planAction(row, action, new Date());
    if (patch === null) throw new BadRequestException({ code: 'invalid_action' });
    if (Object.keys(patch).length === 0) return onboardingView(row);
    // Запоздавший переход не должен снова открыть уже завершённый тур.
    if (action.type === 'position') {
      await this.prisma.onboardingState.updateMany({
        where: { userId, kind: 'new', tourDoneAt: null, skippedAt: null },
        data: patch,
      });
      return this.get(userId);
    }
    const next = await this.prisma.onboardingState.update({ where: { userId }, data: patch, select: SELECT });
    return onboardingView(next);
  }

  /** Награда за тур: ровно один раз на аккаунт (под блокировкой профиля), только после завершённого тура. */
  async claimReward(userId: string) {
    await this.row(userId);
    const award = await this.rubies.claimOnboardingReward(userId, ONBOARDING_CONFIG.rewardRubies);
    return { granted: award !== null, amount: award?.amount ?? 0, balance: award?.balance ?? null };
  }
}
