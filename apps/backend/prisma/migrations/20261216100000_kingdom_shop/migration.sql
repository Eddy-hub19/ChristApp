-- Магазин «Королевства отары»: VIP-флаг и покупки (скорость, телосложение). Только добавляем.
ALTER TYPE "RubyReason" ADD VALUE 'KINGDOM_SHOP';
ALTER TABLE "User" ADD COLUMN "isVip" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "KingdomPerk" (
    "userId" TEXT NOT NULL,
    "speedLvl" INTEGER NOT NULL DEFAULT 0,
    "body" INTEGER NOT NULL DEFAULT 0,
    "bodies" INTEGER[] DEFAULT ARRAY[0]::INTEGER[],
    CONSTRAINT "KingdomPerk_pkey" PRIMARY KEY ("userId")
);
ALTER TABLE "KingdomPerk" ADD CONSTRAINT "KingdomPerk_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
