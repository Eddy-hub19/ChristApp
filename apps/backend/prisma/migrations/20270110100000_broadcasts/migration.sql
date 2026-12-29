CREATE TABLE "Broadcast" (
    "id" TEXT NOT NULL,
    "requestId" VARCHAR(64) NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "body" VARCHAR(300) NOT NULL,
    "url" VARCHAR(200) NOT NULL,
    "audience" VARCHAR(12) NOT NULL,
    "userIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "push" BOOLEAN NOT NULL,
    "bannerHours" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(10) NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "users" INTEGER NOT NULL DEFAULT 0,
    "devices" INTEGER NOT NULL DEFAULT 0,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "removed" INTEGER NOT NULL DEFAULT 0,
    "error" VARCHAR(200),

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Broadcast_requestId_key" ON "Broadcast"("requestId");
CREATE INDEX "Broadcast_status_scheduledAt_idx" ON "Broadcast"("status", "scheduledAt");
CREATE INDEX "Broadcast_createdAt_idx" ON "Broadcast"("createdAt");
