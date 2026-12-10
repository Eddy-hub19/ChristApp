-- Скіни овечки в «Дудлі» за рубіни: нове значення журналу й таблиця покупок (тільки додавання).
-- Відкат: DROP TABLE "DoodleSkinPurchase"; (значення enum у Postgres не видаляється, воно нешкідливе).
ALTER TYPE "RubyReason" ADD VALUE 'DOODLE_SKIN';

CREATE TABLE "DoodleSkinPurchase" (
    "userId" TEXT NOT NULL,
    "skinKey" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoodleSkinPurchase_pkey" PRIMARY KEY ("userId","skinKey")
);

ALTER TABLE "DoodleSkinPurchase" ADD CONSTRAINT "DoodleSkinPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
