-- CreateTable
CREATE TABLE "Channel" (
    "id" TEXT NOT NULL,
    "username" VARCHAR(32) NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(1000) NOT NULL DEFAULT '',
    "accent" VARCHAR(7) NOT NULL DEFAULT '#8b6cf0',
    "avatarAssetId" TEXT,
    "coverAssetId" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "inviteToken" TEXT NOT NULL,
    "sliderEnabled" BOOLEAN NOT NULL DEFAULT true,
    "ownerId" TEXT NOT NULL,
    "subscribersCount" INTEGER NOT NULL DEFAULT 0,
    "lastPostAt" TIMESTAMP(3),
    "lastPushAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelMember" (
    "channelId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" VARCHAR(12) NOT NULL DEFAULT 'SUBSCRIBER',
    "notify" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelMember_pkey" PRIMARY KEY ("channelId","userId")
);

-- CreateTable
CREATE TABLE "ChannelPost" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" VARCHAR(8000) NOT NULL DEFAULT '',
    "access" VARCHAR(12) NOT NULL DEFAULT 'PUBLIC',
    "pinnedAt" TIMESTAMP(3),
    "editedAt" TIMESTAMP(3),
    "views" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelAttachment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "type" VARCHAR(12) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "title" VARCHAR(160) NOT NULL DEFAULT '',
    "artist" VARCHAR(160) NOT NULL DEFAULT '',
    "description" VARCHAR(1000) NOT NULL DEFAULT '',
    "coverAssetId" TEXT,

    CONSTRAINT "ChannelAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelPostReaction" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" VARCHAR(16) NOT NULL,

    CONSTRAINT "ChannelPostReaction_pkey" PRIMARY KEY ("postId","userId","emoji")
);

-- CreateTable
CREATE TABLE "ChannelPostView" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ChannelPostView_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "ChannelCard" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "title" VARCHAR(120) NOT NULL DEFAULT '',
    "description" VARCHAR(300) NOT NULL DEFAULT '',
    "text" VARCHAR(2000) NOT NULL DEFAULT '',
    "imageAssetId" TEXT,
    "audioAssetId" TEXT,
    "audioTitle" VARCHAR(160) NOT NULL DEFAULT '',
    "postId" TEXT,

    CONSTRAINT "ChannelCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelAsset" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "uploaderId" TEXT NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "publicId" TEXT NOT NULL,
    "resourceType" VARCHAR(8) NOT NULL,
    "deliveryType" VARCHAR(16) NOT NULL,
    "format" VARCHAR(12) NOT NULL DEFAULT '',
    "bytes" INTEGER NOT NULL DEFAULT 0,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "url" TEXT NOT NULL DEFAULT '',
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelReport" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "postId" TEXT NOT NULL DEFAULT '',
    "reporterId" TEXT NOT NULL,
    "reason" VARCHAR(500) NOT NULL DEFAULT '',
    "status" VARCHAR(10) NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,

    CONSTRAINT "ChannelReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Channel_username_key" ON "Channel"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Channel_inviteToken_key" ON "Channel"("inviteToken");

-- CreateIndex
CREATE INDEX "Channel_ownerId_idx" ON "Channel"("ownerId");

-- CreateIndex
CREATE INDEX "Channel_isPublic_subscribersCount_idx" ON "Channel"("isPublic", "subscribersCount");

-- CreateIndex
CREATE INDEX "ChannelMember_userId_idx" ON "ChannelMember"("userId");

-- CreateIndex
CREATE INDEX "ChannelPost_channelId_createdAt_idx" ON "ChannelPost"("channelId", "createdAt");

-- CreateIndex
CREATE INDEX "ChannelAttachment_postId_idx" ON "ChannelAttachment"("postId");

-- CreateIndex
CREATE INDEX "ChannelAttachment_assetId_idx" ON "ChannelAttachment"("assetId");

-- CreateIndex
CREATE INDEX "ChannelCard_channelId_position_idx" ON "ChannelCard"("channelId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelAsset_publicId_key" ON "ChannelAsset"("publicId");

-- CreateIndex
CREATE INDEX "ChannelAsset_channelId_idx" ON "ChannelAsset"("channelId");

-- CreateIndex
CREATE INDEX "ChannelAsset_uploaderId_createdAt_idx" ON "ChannelAsset"("uploaderId", "createdAt");

-- CreateIndex
CREATE INDEX "ChannelReport_status_createdAt_idx" ON "ChannelReport"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelReport_channelId_postId_reporterId_key" ON "ChannelReport"("channelId", "postId", "reporterId");

-- AddForeignKey
ALTER TABLE "Channel" ADD CONSTRAINT "Channel_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelMember" ADD CONSTRAINT "ChannelMember_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelMember" ADD CONSTRAINT "ChannelMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPost" ADD CONSTRAINT "ChannelPost_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelAttachment" ADD CONSTRAINT "ChannelAttachment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPostReaction" ADD CONSTRAINT "ChannelPostReaction_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelPostView" ADD CONSTRAINT "ChannelPostView_postId_fkey" FOREIGN KEY ("postId") REFERENCES "ChannelPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelCard" ADD CONSTRAINT "ChannelCard_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelAsset" ADD CONSTRAINT "ChannelAsset_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChannelReport" ADD CONSTRAINT "ChannelReport_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

