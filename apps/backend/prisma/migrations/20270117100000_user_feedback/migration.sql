-- AlterTable
ALTER TABLE "User" ADD COLUMN     "feedbackPromptSeen" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" VARCHAR(64) NOT NULL,
    "rating" INTEGER,
    "section" VARCHAR(16) NOT NULL DEFAULT '',
    "updateVersion" INTEGER,
    "appVersion" VARCHAR(40) NOT NULL DEFAULT '',
    "locale" VARCHAR(2) NOT NULL DEFAULT 'ru',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackItem" (
    "id" TEXT NOT NULL,
    "feedbackId" TEXT NOT NULL,
    "category" VARCHAR(8) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "text" VARCHAR(1000) NOT NULL,
    "status" VARCHAR(12) NOT NULL DEFAULT 'new',
    "priority" VARCHAR(8) NOT NULL DEFAULT 'none',
    "note" VARCHAR(2000) NOT NULL DEFAULT '',
    "reply" VARCHAR(2000) NOT NULL DEFAULT '',
    "repliedAt" TIMESTAMP(3),
    "notifiedAt" TIMESTAMP(3),

    CONSTRAINT "FeedbackItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackAttachment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "feedbackId" TEXT,
    "category" VARCHAR(8) NOT NULL DEFAULT '',
    "publicId" TEXT NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "format" VARCHAR(12) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Feedback_userId_createdAt_idx" ON "Feedback"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Feedback_archivedAt_createdAt_idx" ON "Feedback"("archivedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Feedback_userId_clientId_key" ON "Feedback"("userId", "clientId");

-- CreateIndex
CREATE INDEX "FeedbackItem_feedbackId_idx" ON "FeedbackItem"("feedbackId");

-- CreateIndex
CREATE INDEX "FeedbackItem_status_category_idx" ON "FeedbackItem"("status", "category");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackAttachment_publicId_key" ON "FeedbackAttachment"("publicId");

-- CreateIndex
CREATE INDEX "FeedbackAttachment_feedbackId_idx" ON "FeedbackAttachment"("feedbackId");

-- CreateIndex
CREATE INDEX "FeedbackAttachment_userId_createdAt_idx" ON "FeedbackAttachment"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackItem" ADD CONSTRAINT "FeedbackItem_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackAttachment" ADD CONSTRAINT "FeedbackAttachment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackAttachment" ADD CONSTRAINT "FeedbackAttachment_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
