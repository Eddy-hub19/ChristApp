-- CreateTable
CREATE TABLE "ChannelSong" (
    "postId" TEXT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "artist" VARCHAR(160) NOT NULL DEFAULT '',
    "authors" VARCHAR(240) NOT NULL DEFAULT '',
    "album" VARCHAR(160) NOT NULL DEFAULT '',
    "songKey" VARCHAR(4) NOT NULL DEFAULT '',
    "bpm" INTEGER,
    "timeSignature" VARCHAR(8) NOT NULL DEFAULT '',
    "capo" INTEGER,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "searchText" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ChannelSong_pkey" PRIMARY KEY ("postId")
);

-- AddForeignKey
ALTER TABLE "ChannelSong" ADD CONSTRAINT "ChannelSong_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
