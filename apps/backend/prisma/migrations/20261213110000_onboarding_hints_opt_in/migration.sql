-- Онбординг: явное согласие на подсказки («Показывать все подсказки снова»). Существующие строки не меняются (NULL).
-- Отказ хранится в уже существующем skippedAt. Откат (вручную): ALTER TABLE "OnboardingState" DROP COLUMN "hintsOnAt";
ALTER TABLE "OnboardingState" ADD COLUMN "hintsOnAt" TIMESTAMP(3);
