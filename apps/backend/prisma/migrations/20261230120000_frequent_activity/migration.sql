CREATE TABLE "FeatureUsage" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "feature" VARCHAR(32) NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "FeatureUsage_pkey" PRIMARY KEY ("userId", "day", "feature")
);

CREATE TABLE "SharedActivity" (
    "userId" TEXT NOT NULL,
    "peerId" TEXT NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "day" DATE NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SharedActivity_pkey" PRIMARY KEY ("userId", "peerId", "kind", "day")
);

CREATE INDEX "SharedActivity_userId_day_idx" ON "SharedActivity"("userId", "day");
CREATE INDEX "SharedActivity_peerId_idx" ON "SharedActivity"("peerId");

ALTER TABLE "FeatureUsage" ADD CONSTRAINT "FeatureUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SharedActivity" ADD CONSTRAINT "SharedActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SharedActivity" ADD CONSTRAINT "SharedActivity_peerId_fkey" FOREIGN KEY ("peerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Стартовая история из того, что уже есть: общие королевства и принятые приглашения в кино.
INSERT INTO "SharedActivity" ("userId", "peerId", "kind", "day", "minutes")
SELECT v."userId", v."peerId", 'invite', v."day", 0 FROM (
    SELECT "ownerId" AS "userId", "guestId" AS "peerId", "updatedAt"::date AS "day" FROM "KingdomRoom" WHERE "guestId" IS NOT NULL AND "guestId" <> "ownerId"
    UNION
    SELECT "guestId", "ownerId", "updatedAt"::date FROM "KingdomRoom" WHERE "guestId" IS NOT NULL AND "guestId" <> "ownerId"
    UNION
    SELECT "userId", "invitedById", "joinedAt"::date FROM "WatchRoomMember" WHERE "status" = 'JOINED' AND "invitedById" IS NOT NULL AND "joinedAt" IS NOT NULL AND "invitedById" <> "userId"
    UNION
    SELECT "invitedById", "userId", "joinedAt"::date FROM "WatchRoomMember" WHERE "status" = 'JOINED' AND "invitedById" IS NOT NULL AND "joinedAt" IS NOT NULL AND "invitedById" <> "userId"
) v
JOIN "User" u ON u."id" = v."userId"
JOIN "User" p ON p."id" = v."peerId"
ON CONFLICT DO NOTHING;
