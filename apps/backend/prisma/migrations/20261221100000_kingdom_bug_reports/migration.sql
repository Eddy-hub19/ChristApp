CREATE TABLE "KingdomBugReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "username" VARCHAR(64) NOT NULL,
    "text" VARCHAR(4000) NOT NULL DEFAULT '',
    "images" TEXT[],
    "status" VARCHAR(8) NOT NULL DEFAULT 'new',
    "roomCode" VARCHAR(8) NOT NULL DEFAULT '',
    "roomName" VARCHAR(80) NOT NULL DEFAULT '',
    "chapter" INTEGER NOT NULL DEFAULT 0,
    "territory" INTEGER NOT NULL DEFAULT -1,
    "interior" INTEGER NOT NULL DEFAULT -1,
    "x" INTEGER NOT NULL DEFAULT 0,
    "y" INTEGER NOT NULL DEFAULT 0,
    "mode" VARCHAR(8) NOT NULL DEFAULT 'coop',
    "version" VARCHAR(40) NOT NULL DEFAULT '',
    "device" VARCHAR(200) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KingdomBugReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KingdomBugReport_status_createdAt_idx" ON "KingdomBugReport"("status", "createdAt" DESC);
CREATE INDEX "KingdomBugReport_chapter_idx" ON "KingdomBugReport"("chapter");
