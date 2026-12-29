CREATE TABLE "ErrorGroup" (
    "id" TEXT NOT NULL,
    "fingerprint" VARCHAR(40) NOT NULL,
    "source" VARCHAR(8) NOT NULL,
    "level" VARCHAR(8) NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "context" VARCHAR(160),
    "firstSeenAt" TIMESTAMP(3) NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ErrorGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ErrorOccurrence" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "requestId" VARCHAR(64),
    "userId" TEXT,

    CONSTRAINT "ErrorOccurrence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ErrorGroup_fingerprint_key" ON "ErrorGroup"("fingerprint");
CREATE INDEX "ErrorGroup_lastSeenAt_idx" ON "ErrorGroup"("lastSeenAt");
CREATE INDEX "ErrorOccurrence_groupId_at_idx" ON "ErrorOccurrence"("groupId", "at");
CREATE INDEX "ErrorOccurrence_requestId_idx" ON "ErrorOccurrence"("requestId");

ALTER TABLE "ErrorOccurrence" ADD CONSTRAINT "ErrorOccurrence_groupId_fkey"
    FOREIGN KEY ("groupId") REFERENCES "ErrorGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
