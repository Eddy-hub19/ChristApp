-- Даров на человека стало три: расширяем проверку слота (уникальный (userId, slot) остаётся и держит лимит)
ALTER TABLE "BethlehemGift" DROP CONSTRAINT "BethlehemGift_slot_check";
ALTER TABLE "BethlehemGift" ADD CONSTRAINT "BethlehemGift_slot_check" CHECK ("slot" IN (1, 2, 3));
