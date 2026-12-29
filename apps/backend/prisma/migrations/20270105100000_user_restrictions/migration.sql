CREATE TABLE "UserRestriction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "until" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revokedById" TEXT,

    CONSTRAINT "UserRestriction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UserRestriction_userId_createdAt_idx" ON "UserRestriction"("userId", "createdAt");
CREATE INDEX "UserRestriction_revokedAt_until_idx" ON "UserRestriction"("revokedAt", "until");

ALTER TABLE "UserRestriction" ADD CONSTRAINT "UserRestriction_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
