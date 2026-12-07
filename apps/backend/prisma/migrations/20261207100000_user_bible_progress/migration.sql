-- Bible reading progress shown in the user profile. Additive: four nullable/defaulted columns on "User".
ALTER TABLE "User" ADD COLUMN "bibleChaptersRead" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "bibleLastBook" VARCHAR(3);
ALTER TABLE "User" ADD COLUMN "bibleLastChapter" INTEGER;
ALTER TABLE "User" ADD COLUMN "bibleLastReadAt" TIMESTAMP(3);
