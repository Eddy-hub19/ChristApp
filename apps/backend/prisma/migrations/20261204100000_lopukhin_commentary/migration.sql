-- Lopukhin commentary parsed from azbyka.ru. Additive: one new table.

-- CreateTable
CREATE TABLE "LopukhinCommentary" (
    "id" TEXT NOT NULL,
    "bookSlug" VARCHAR(16) NOT NULL,
    "bookName" VARCHAR(64) NOT NULL,
    "bookNumber" INTEGER NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verseStart" INTEGER NOT NULL,
    "verseEnd" INTEGER NOT NULL DEFAULT 0,
    "reference" VARCHAR(64),
    "quote" TEXT,
    "text" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LopukhinCommentary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LopukhinCommentary_bookNumber_chapter_idx" ON "LopukhinCommentary"("bookNumber", "chapter");

-- CreateIndex
CREATE UNIQUE INDEX "LopukhinCommentary_bookSlug_chapter_verseStart_verseEnd_key" ON "LopukhinCommentary"("bookSlug", "chapter", "verseStart", "verseEnd");
