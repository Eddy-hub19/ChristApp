-- Christ Radio per-track stats: listens counter, likes and emoji reactions. Additive: one column with a default, two new tables.

-- AlterTable
ALTER TABLE "RadioTrack" ADD COLUMN "listens" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "RadioTrackLike" (
    "trackId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RadioTrackLike_pkey" PRIMARY KEY ("trackId","userId")
);

-- CreateTable
CREATE TABLE "RadioTrackReaction" (
    "trackId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" VARCHAR(16) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RadioTrackReaction_pkey" PRIMARY KEY ("trackId","userId","type")
);

-- CreateIndex
CREATE INDEX "RadioTrackLike_userId_idx" ON "RadioTrackLike"("userId");

-- CreateIndex
CREATE INDEX "RadioTrackReaction_userId_idx" ON "RadioTrackReaction"("userId");

-- AddForeignKey
ALTER TABLE "RadioTrackLike" ADD CONSTRAINT "RadioTrackLike_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "RadioTrack"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RadioTrackLike" ADD CONSTRAINT "RadioTrackLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RadioTrackReaction" ADD CONSTRAINT "RadioTrackReaction_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "RadioTrack"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RadioTrackReaction" ADD CONSTRAINT "RadioTrackReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
