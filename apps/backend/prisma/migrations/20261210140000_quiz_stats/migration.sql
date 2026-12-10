-- Статистика «Библейской викторины» в профиле: партии и победы (только добавление колонок).
-- Откат: ALTER TABLE "User" DROP COLUMN "quizGames", DROP COLUMN "quizWins";
ALTER TABLE "User" ADD COLUMN "quizGames" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "quizWins" INTEGER NOT NULL DEFAULT 0;
