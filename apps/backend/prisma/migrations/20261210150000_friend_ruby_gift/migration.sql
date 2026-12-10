-- Подарок рубина другу: две новые причины журнала (только добавление значений enum).
-- Откат не нужен: значения enum в Postgres не удаляются, они безвредны.
ALTER TYPE "RubyReason" ADD VALUE 'FRIEND_GIFT_SENT';
ALTER TYPE "RubyReason" ADD VALUE 'FRIEND_GIFT_RECEIVED';
