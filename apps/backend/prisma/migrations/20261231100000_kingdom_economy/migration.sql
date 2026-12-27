CREATE TABLE "KingdomPrice" (
    "key" VARCHAR(32) NOT NULL,
    "value" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "KingdomPrice_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "KingdomPriceHistory" (
    "id" TEXT NOT NULL,
    "key" VARCHAR(32) NOT NULL,
    "oldValue" INTEGER NOT NULL,
    "newValue" INTEGER NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KingdomPriceHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "KingdomPriceHistory_createdAt_idx" ON "KingdomPriceHistory"("createdAt");

ALTER TABLE "KingdomPerk" ADD COLUMN "unlockedSkins" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- Всё купленное до смены цен остаётся доступным в королевстве без доплаты.
INSERT INTO "KingdomPerk" ("userId", "unlockedSkins")
SELECT "userId", array_agg("skinId") FROM "FlockSkinPurchase" GROUP BY "userId"
ON CONFLICT ("userId") DO UPDATE SET "unlockedSkins" = EXCLUDED."unlockedSkins";

-- Уже пройденные подглавы, за которые раньше не платили (а теперь платят), задним числом не начисляются:
-- отмечаем их нулевой записью. Подглавы с прежней наградой не трогаем, чтобы не потерять повтор после сбоя.
INSERT INTO "KingdomReward" ("userId", "key", "amount")
SELECT DISTINCT u.id, 'chapter:' || r.key, 0
FROM "KingdomRoom" k
CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(k.state::jsonb -> 'rewardees') = 'object' THEN k.state::jsonb -> 'rewardees' ELSE '{}'::jsonb END) r
CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(r.value) = 'array' THEN r.value ELSE '[]'::jsonb END) p
JOIN "User" u ON u.id = p
WHERE r.key IN ('49','57','60','66','75','79','85','89','94','104','109','114','119','124','129','134','139','144','149','154','159','164','169','174','179','184','189')
ON CONFLICT ("userId", "key") DO NOTHING;
