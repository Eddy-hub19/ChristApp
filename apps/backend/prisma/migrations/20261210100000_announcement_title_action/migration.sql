-- Необязательные поля плашки-объявления: заголовок и внутренняя ссылка для кнопки.
-- Только добавление nullable-колонок: существующие строки не меняются.
-- Откат: ALTER TABLE "Announcement" DROP COLUMN "title", DROP COLUMN "actionHref";
ALTER TABLE "Announcement" ADD COLUMN "title" TEXT,
ADD COLUMN "actionHref" TEXT;
