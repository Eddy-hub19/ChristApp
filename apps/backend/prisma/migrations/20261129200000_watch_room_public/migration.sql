-- Public Cinema rooms: anyone can find and join them without an invitation. Additive: one new column with a default, one index.

-- AlterTable
ALTER TABLE "WatchRoom" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "WatchRoom_isPublic_createdAt_idx" ON "WatchRoom"("isPublic", "createdAt");
