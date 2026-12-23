-- Индексы по результатам EXPLAIN ANALYZE (527k сообщений):
--  * Message(senderId, createdAt): MAX(createdAt) по 300 отправителям 957 мс -> 8.7 мс (индекс ~11 МБ на 70 МБ таблицы);
--  * RefreshSession(expiresAt): периодическая чистка просроченных сессий без полного скана.
-- На большой таблице Message индекс можно создать заранее вручную без блокировки записи:
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");
-- (IF NOT EXISTS ниже сделает миграцию безопасной после такого ручного шага.)
CREATE INDEX IF NOT EXISTS "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");
CREATE INDEX IF NOT EXISTS "RefreshSession_expiresAt_idx" ON "RefreshSession"("expiresAt");
