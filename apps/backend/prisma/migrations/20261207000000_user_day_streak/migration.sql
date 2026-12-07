-- Day streak moved from browser localStorage to the server. Additive: two columns on "User".
ALTER TABLE "User" ADD COLUMN "streakLastYmd" VARCHAR(10);
ALTER TABLE "User" ADD COLUMN "streakCount" INTEGER NOT NULL DEFAULT 0;
