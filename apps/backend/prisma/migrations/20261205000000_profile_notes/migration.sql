-- Profile notes: free-form notes shown in the user's profile. Additive: one new table.

-- CreateTable
CREATE TABLE "ProfileNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileNote_userId_createdAt_idx" ON "ProfileNote"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProfileNote" ADD CONSTRAINT "ProfileNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
