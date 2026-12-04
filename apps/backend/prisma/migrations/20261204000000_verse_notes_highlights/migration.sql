-- Bible: notes on saved verses and server-side verse highlights. Additive: one nullable column, one new table.

-- AlterTable
ALTER TABLE "SavedVerse" ADD COLUMN "note" TEXT;

-- CreateTable
CREATE TABLE "VerseHighlight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookId" VARCHAR(8) NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verse" INTEGER NOT NULL,
    "color" VARCHAR(7) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerseHighlight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VerseHighlight_userId_bookId_chapter_idx" ON "VerseHighlight"("userId", "bookId", "chapter");

-- CreateIndex
CREATE UNIQUE INDEX "VerseHighlight_userId_bookId_chapter_verse_key" ON "VerseHighlight"("userId", "bookId", "chapter", "verse");

-- AddForeignKey
ALTER TABLE "VerseHighlight" ADD CONSTRAINT "VerseHighlight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
