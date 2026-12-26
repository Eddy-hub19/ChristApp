-- AlterTable
ALTER TABLE "User" ADD COLUMN "kingdomTester" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "KingdomBugReport" ADD COLUMN "testContext" JSONB;

-- CreateTable
CREATE TABLE "KingdomTestRoom" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "guestId" TEXT,
    "seed" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL DEFAULT 1,
    "state" JSONB NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL DEFAULT 'coop',
    "pendingAction" TEXT,
    "pendingBy" TEXT,
    "scenario" JSONB,
    "checkpoint" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KingdomTestRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KingdomTestResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "chapter" INTEGER NOT NULL,
    "event" VARCHAR(32) NOT NULL DEFAULT '',
    "ok" BOOLEAN NOT NULL,
    "note" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KingdomTestResult_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "KingdomTestRoom_ownerId_idx" ON "KingdomTestRoom"("ownerId");
CREATE INDEX "KingdomTestRoom_guestId_idx" ON "KingdomTestRoom"("guestId");
CREATE INDEX "KingdomTestResult_createdAt_idx" ON "KingdomTestResult"("createdAt" DESC);
