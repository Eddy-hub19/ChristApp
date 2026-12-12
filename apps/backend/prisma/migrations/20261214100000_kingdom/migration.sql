-- «Королівство отари»: кімнати кооперативу й разові нагороди за глави.
ALTER TYPE "RubyReason" ADD VALUE 'KINGDOM_CHAPTER';

CREATE TABLE "KingdomRoom" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "guestId" TEXT,
    "seed" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL DEFAULT 1,
    "state" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KingdomRoom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KingdomReward" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KingdomReward_pkey" PRIMARY KEY ("userId","key")
);

CREATE UNIQUE INDEX "KingdomRoom_ownerId_key" ON "KingdomRoom"("ownerId");
CREATE INDEX "KingdomRoom_guestId_idx" ON "KingdomRoom"("guestId");

ALTER TABLE "KingdomRoom" ADD CONSTRAINT "KingdomRoom_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KingdomRoom" ADD CONSTRAINT "KingdomRoom_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "KingdomReward" ADD CONSTRAINT "KingdomReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
