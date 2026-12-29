CREATE TABLE "ActivityDay" (
    "day" DATE NOT NULL,
    "section" VARCHAR(16) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ActivityDay_pkey" PRIMARY KEY ("day", "section", "userId")
);

CREATE INDEX "ActivityDay_userId_idx" ON "ActivityDay"("userId");

ALTER TABLE "ActivityDay" ADD CONSTRAINT "ActivityDay_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
