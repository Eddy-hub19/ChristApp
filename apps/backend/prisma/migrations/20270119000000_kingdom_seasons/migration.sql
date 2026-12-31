-- CreateTable
CREATE TABLE "KingdomSeason" (
    "id" VARCHAR(16) NOT NULL,
    "settings" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KingdomSeason_pkey" PRIMARY KEY ("id")
);
