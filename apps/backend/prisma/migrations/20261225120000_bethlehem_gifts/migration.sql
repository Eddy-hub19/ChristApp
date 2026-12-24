CREATE TABLE "BethlehemGift" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BethlehemGift_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BethlehemGift_slot_check" CHECK ("slot" IN (1, 2))
);

CREATE UNIQUE INDEX "BethlehemGift_userId_slot_key" ON "BethlehemGift"("userId", "slot");
CREATE INDEX "BethlehemGift_createdAt_idx" ON "BethlehemGift"("createdAt");

ALTER TABLE "BethlehemGift" ADD CONSTRAINT "BethlehemGift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
