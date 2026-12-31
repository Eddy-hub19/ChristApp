-- CreateTable
CREATE TABLE "NewYearConfig" (
    "id" VARCHAR(16) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "greetingAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NewYearConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewYearItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" VARCHAR(8) NOT NULL,
    "slot" INTEGER NOT NULL DEFAULT 0,
    "design" VARCHAR(24) NOT NULL,
    "zone" INTEGER NOT NULL,
    "spot" INTEGER NOT NULL,
    "wish" VARCHAR(300) NOT NULL DEFAULT '',
    "wishHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewYearItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewYearParticipant" (
    "userId" TEXT NOT NULL,
    "showName" BOOLEAN NOT NULL DEFAULT false,
    "seenIntroAt" TIMESTAMP(3),
    "seenGreetingAt" TIMESTAMP(3),

    CONSTRAINT "NewYearParticipant_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "NewYearWishReport" (
    "itemId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,

    CONSTRAINT "NewYearWishReport_pkey" PRIMARY KEY ("itemId","reporterId")
);

-- CreateIndex
CREATE UNIQUE INDEX "NewYearItem_userId_kind_slot_key" ON "NewYearItem"("userId", "kind", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "NewYearItem_kind_zone_spot_key" ON "NewYearItem"("kind", "zone", "spot");

-- AddForeignKey
ALTER TABLE "NewYearItem" ADD CONSTRAINT "NewYearItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewYearParticipant" ADD CONSTRAINT "NewYearParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewYearWishReport" ADD CONSTRAINT "NewYearWishReport_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "NewYearItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
