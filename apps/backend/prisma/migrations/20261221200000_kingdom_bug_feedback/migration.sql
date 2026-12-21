ALTER TABLE "KingdomBugReport" ADD COLUMN "fixedAt" TIMESTAMP(3),
ADD COLUMN "seenAt" TIMESTAMP(3);
CREATE INDEX "KingdomBugReport_userId_status_idx" ON "KingdomBugReport"("userId", "status");
