-- Admin announcements (in-app banner) and anonymous daily Bible reading counters. Additive: two new tables.

-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Announcement_expiresAt_idx" ON "Announcement"("expiresAt");

-- CreateTable
CREATE TABLE "BibleReadDaily" (
    "day" DATE NOT NULL,
    "bookId" VARCHAR(3) NOT NULL,
    "reads" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BibleReadDaily_pkey" PRIMARY KEY ("day","bookId")
);
