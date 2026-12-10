-- Онбординг: таблица прогресса и причина журнала рубинов для награды за тур.
-- Откат (вручную, если нужно): DROP TABLE "OnboardingState"; значение enum "RubyReason"."ONBOARDING" в Postgres не удаляется, оно безвредно.
ALTER TYPE "RubyReason" ADD VALUE 'ONBOARDING';

CREATE TABLE "OnboardingState" (
    "userId" TEXT NOT NULL,
    "kind" VARCHAR(8) NOT NULL DEFAULT 'new',
    "welcomeDoneAt" TIMESTAMP(3),
    "skippedAt" TIMESTAMP(3),
    "tourStep" INTEGER NOT NULL DEFAULT 0,
    "tourDoneAt" TIMESTAMP(3),
    "hintsSeen" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "version" INTEGER NOT NULL DEFAULT 0,
    "rewardClaimedAt" TIMESTAMP(3),
    "legacyOfferAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingState_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "OnboardingState" ADD CONSTRAINT "OnboardingState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Все, кто зарегистрирован до этой миграции, считаются «существующими»: им не навязываем плашку и тур,
-- а один раз предлагаем мягкую кнопку «Посмотреть, что нового». Новые пользователи получают строку kind='new' при первом обращении.
INSERT INTO "OnboardingState" ("userId", "kind", "updatedAt")
SELECT "id", 'legacy', CURRENT_TIMESTAMP FROM "User";
