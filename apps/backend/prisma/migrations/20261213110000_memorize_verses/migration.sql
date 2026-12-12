-- «Запоминание стихов»: три новые таблицы (существующие данные не затрагиваются).
-- Откат: DROP TABLE "MemorizeAnswer"; DROP TABLE "MemorizeStats"; DROP TABLE "MemorizeVerse";
CREATE TABLE "MemorizeVerse" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "translation" VARCHAR(12) NOT NULL,
    "bookId" VARCHAR(8) NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verseStart" INTEGER NOT NULL,
    "verseEnd" INTEGER NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3),
    "successes" INTEGER NOT NULL DEFAULT 0,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lastAnswerAt" TIMESTAMP(3),
    "learnedAt" TIMESTAMP(3),
    "rewardGrantedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemorizeVerse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MemorizeAnswer" (
    "userId" TEXT NOT NULL,
    "answerId" VARCHAR(64) NOT NULL,
    "verseId" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "task" VARCHAR(16) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemorizeAnswer_pkey" PRIMARY KEY ("userId","answerId")
);

CREATE TABLE "MemorizeStats" (
    "userId" TEXT NOT NULL,
    "streak" INTEGER NOT NULL DEFAULT 0,
    "bestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastDay" VARCHAR(10),

    CONSTRAINT "MemorizeStats_pkey" PRIMARY KEY ("userId")
);

CREATE UNIQUE INDEX "MemorizeVerse_ref_key" ON "MemorizeVerse"("userId", "translation", "bookId", "chapter", "verseStart", "verseEnd");
CREATE INDEX "MemorizeVerse_userId_dueAt_idx" ON "MemorizeVerse"("userId", "dueAt");
CREATE INDEX "MemorizeAnswer_verseId_idx" ON "MemorizeAnswer"("verseId");

ALTER TABLE "MemorizeVerse" ADD CONSTRAINT "MemorizeVerse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemorizeAnswer" ADD CONSTRAINT "MemorizeAnswer_verseId_fkey" FOREIGN KEY ("verseId") REFERENCES "MemorizeVerse"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemorizeStats" ADD CONSTRAINT "MemorizeStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
