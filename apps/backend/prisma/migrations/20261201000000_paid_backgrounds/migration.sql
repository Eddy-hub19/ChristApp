-- Платні спеціальні фони застосунку: нова причина в журналі смарагдів і таблиця покупок.
ALTER TYPE "EmeraldReason" ADD VALUE 'BACKGROUND_PURCHASE_EMERALD';

-- CreateTable
CREATE TABLE "BackgroundPurchase" (
    "userId" TEXT NOT NULL,
    "backgroundId" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackgroundPurchase_pkey" PRIMARY KEY ("userId","backgroundId")
);

-- AddForeignKey
ALTER TABLE "BackgroundPurchase" ADD CONSTRAINT "BackgroundPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
