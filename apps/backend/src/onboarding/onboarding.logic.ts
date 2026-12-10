import { ONBOARDING_CONFIG } from './onboarding.config';

export type OnboardingRow = {
  kind: string;
  welcomeDoneAt: Date | null;
  skippedAt: Date | null;
  tourStep: number;
  tourDoneAt: Date | null;
  hintsSeen: string[];
  version: number;
  rewardClaimedAt: Date | null;
  legacyOfferAt: Date | null;
};

export type OnboardingAction =
  | { type: 'welcome_done' }
  | { type: 'skip' }
  | { type: 'tour_step'; step: number }
  | { type: 'tour_done' }
  | { type: 'hint_seen'; id: string }
  | { type: 'legacy_offer_shown' }
  | { type: 'replay' }
  | { type: 'hints_reset' };

export const MAX_HINTS = 200;
const HINT_ID = /^[a-z0-9][a-z0-9_.-]{0,39}$/;

export function isHintId(id: unknown): id is string {
  return typeof id === 'string' && HINT_ID.test(id);
}

/** Что показать клиенту: вычисляется на сервере, чтобы правила не расходились между устройствами. */
export function onboardingFlags(row: OnboardingRow) {
  const isNew = row.kind === 'new';
  const skipped = row.skippedAt !== null;
  return {
    showWelcome: isNew && !skipped && row.welcomeDoneAt === null && row.tourDoneAt === null,
    showTour: isNew && !skipped && row.welcomeDoneAt !== null && row.tourDoneAt === null,
    showLegacyOffer: ONBOARDING_CONFIG.legacyOffer && row.kind === 'legacy' && row.legacyOfferAt === null && row.skippedAt === null,
    /** Подсказки по разделам: не показываем тем, кто пропустил, и пока идёт плашка/тур. */
    hintsEnabled: !skipped && (row.kind === 'legacy' || row.tourDoneAt !== null),
    rewardAvailable: ONBOARDING_CONFIG.rewardRubies > 0 && row.tourDoneAt !== null && row.rewardClaimedAt === null,
  };
}

export type OnboardingPatch = Partial<{
  kind: string;
  welcomeDoneAt: Date | null;
  skippedAt: Date | null;
  tourStep: number;
  tourDoneAt: Date | null;
  hintsSeen: string[];
  version: number;
  legacyOfferAt: Date;
}>;

/** Чистая функция перехода состояния: возвращает изменения (пустой объект - ничего не менять). Некорректные действия отбрасываются. */
export function planAction(row: OnboardingRow, action: OnboardingAction, now: Date): OnboardingPatch | null {
  switch (action.type) {
    case 'welcome_done':
      return row.welcomeDoneAt ? {} : { welcomeDoneAt: now };
    case 'skip':
      return { skippedAt: row.skippedAt ?? now, welcomeDoneAt: row.welcomeDoneAt ?? now, version: ONBOARDING_CONFIG.tutorialVersion };
    case 'tour_step': {
      if (!Number.isInteger(action.step) || action.step < 0 || action.step > ONBOARDING_CONFIG.tourSteps) return null;
      // прогресс только растёт: старый запрос с другого устройства не откатывает шаг
      return action.step > row.tourStep ? { tourStep: action.step } : {};
    }
    case 'tour_done':
      if (row.tourDoneAt) return {};
      return { tourDoneAt: now, tourStep: ONBOARDING_CONFIG.tourSteps, welcomeDoneAt: row.welcomeDoneAt ?? now, version: ONBOARDING_CONFIG.tutorialVersion };
    case 'hint_seen': {
      if (!isHintId(action.id)) return null;
      if (row.hintsSeen.includes(action.id)) return {};
      if (row.hintsSeen.length >= MAX_HINTS) return null;
      return { hintsSeen: [...row.hintsSeen, action.id] };
    }
    case 'legacy_offer_shown':
      return row.legacyOfferAt ? {} : { legacyOfferAt: now };
    case 'replay':
      // «Пройти знакомство заново»: плашка и тур снова (для любого пользователя); награда и закрытые подсказки не сбрасываются
      return { kind: 'new', welcomeDoneAt: null, skippedAt: null, tourStep: 0, tourDoneAt: null };
    case 'hints_reset':
      return { hintsSeen: [] };
    default:
      return null;
  }
}
