-- AlterTable
ALTER TABLE "Channel" ADD COLUMN     "commentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "design" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "sliderAuto" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sliderSize" VARCHAR(8) NOT NULL DEFAULT 'medium';

-- AlterTable
ALTER TABLE "ChannelPost" ADD COLUMN     "commentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sectionId" TEXT;

-- AlterTable
ALTER TABLE "ChannelCard" ADD COLUMN     "wide" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ChannelSection" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "title" VARCHAR(40) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ChannelSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelCollection" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000) NOT NULL DEFAULT '',
    "coverAssetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelCollection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelCollectionItem" (
    "collectionId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ChannelCollectionItem_pkey" PRIMARY KEY ("collectionId","postId","assetId")
);

-- CreateTable
CREATE TABLE "ChannelComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "parentId" TEXT,
    "text" VARCHAR(1000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelPoll" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "question" VARCHAR(200) NOT NULL,
    "options" TEXT[],
    "multiple" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ChannelPoll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelPollVote" (
    "pollId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "option" INTEGER NOT NULL,

    CONSTRAINT "ChannelPollVote_pkey" PRIMARY KEY ("pollId","userId","option")
);

-- CreateTable
CREATE TABLE "ChannelPostSave" (
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelPostSave_pkey" PRIMARY KEY ("userId","postId")
);

-- CreateIndex
CREATE INDEX "ChannelSection_channelId_position_idx" ON "ChannelSection"("channelId", "position");

-- CreateIndex
CREATE INDEX "ChannelCollection_channelId_createdAt_idx" ON "ChannelCollection"("channelId", "createdAt");

-- CreateIndex
CREATE INDEX "ChannelCollectionItem_postId_idx" ON "ChannelCollectionItem"("postId");

-- CreateIndex
CREATE INDEX "ChannelComment_postId_createdAt_idx" ON "ChannelComment"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "ChannelComment_authorId_createdAt_idx" ON "ChannelComment"("authorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelPoll_postId_key" ON "ChannelPoll"("postId");

-- CreateIndex
CREATE INDEX "ChannelPost_channelId_sectionId_createdAt_idx" ON "ChannelPost"("channelId", "sectionId", "createdAt");

-- AddForeignKey
ALTER TABLE "ChannelPost" ADD CONSTRAINT "ChannelPost_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "ChannelSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelSection" ADD CONSTRAINT "ChannelSection_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelCollection" ADD CONSTRAINT "ChannelCollection_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelCollectionItem" ADD CONSTRAINT "ChannelCollectionItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "ChannelCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelCollectionItem" ADD CONSTRAINT "ChannelCollectionItem_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelComment" ADD CONSTRAINT "ChannelComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelComment" ADD CONSTRAINT "ChannelComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelComment" ADD CONSTRAINT "ChannelComment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ChannelComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPoll" ADD CONSTRAINT "ChannelPoll_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPollVote" ADD CONSTRAINT "ChannelPollVote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "ChannelPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPostSave" ADD CONSTRAINT "ChannelPostSave_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
