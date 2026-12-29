CREATE TABLE "FeatureFlag" (
    "key" VARCHAR(40) NOT NULL,
    "audience" VARCHAR(12) NOT NULL DEFAULT 'all',
    "userIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "percent" INTEGER NOT NULL DEFAULT 0,
    "value" INTEGER,
    "message" JSONB,
    "updatedById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeatureFlag_pkey" PRIMARY KEY ("key")
);
