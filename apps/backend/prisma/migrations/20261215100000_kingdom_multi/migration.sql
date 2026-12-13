-- «Королівство отари»: кілька королівств на користувача, режими solo/coop, назви, запити на видалення/скидання.
-- Лише додаємо: існуючі рядки (state, chapter, seed) не змінюються; старі королівства стають coop з порожньою назвою.
DROP INDEX "KingdomRoom_ownerId_key";
CREATE INDEX "KingdomRoom_ownerId_idx" ON "KingdomRoom"("ownerId");

ALTER TABLE "KingdomRoom" ADD COLUMN "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "KingdomRoom" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'coop';
ALTER TABLE "KingdomRoom" ADD COLUMN "pendingAction" TEXT;
ALTER TABLE "KingdomRoom" ADD COLUMN "pendingBy" TEXT;
