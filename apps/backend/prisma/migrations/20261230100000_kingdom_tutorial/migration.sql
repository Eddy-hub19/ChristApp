-- CreateTable
CREATE TABLE "KingdomTutorial" (
    "userId" TEXT NOT NULL,
    "done" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skipped" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "seen" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" VARCHAR(32),
    "step" INTEGER NOT NULL DEFAULT 0,
    "hints" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KingdomTutorial_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "KingdomTutorial" ADD CONSTRAINT "KingdomTutorial_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
