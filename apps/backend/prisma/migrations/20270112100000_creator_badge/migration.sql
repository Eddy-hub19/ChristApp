-- Плашка «Создатель Christ App»: закреплена за аккаунтом (по id), смена ника её не переносит.
ALTER TABLE "User" ADD COLUMN "isCreator" BOOLEAN NOT NULL DEFAULT false;
UPDATE "User" SET "isCreator" = true WHERE lower("username") = 'neskai';
