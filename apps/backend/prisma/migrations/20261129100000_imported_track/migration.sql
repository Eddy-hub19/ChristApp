-- Playlist import: cache of already downloaded tracks keyed by source video id. Additive: one new table.

-- CreateTable
CREATE TABLE "ImportedTrack" (
    "id" TEXT NOT NULL,
    "sourceVideoId" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "artist" VARCHAR(200) NOT NULL DEFAULT '',
    "audioUrl" TEXT NOT NULL,
    "coverUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportedTrack_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ImportedTrack_sourceVideoId_key" ON "ImportedTrack"("sourceVideoId");
