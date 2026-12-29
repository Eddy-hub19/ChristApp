CREATE TABLE "MetricSample" (
    "id" SERIAL NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "MetricSample_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AlertEvent" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "level" VARCHAR(8) NOT NULL,
    "value" DOUBLE PRECISION,
    "detail" VARCHAR(120),
    "openedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "AlertEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MetricSample_at_idx" ON "MetricSample"("at");
CREATE INDEX "AlertEvent_openedAt_idx" ON "AlertEvent"("openedAt");
CREATE INDEX "AlertEvent_closedAt_idx" ON "AlertEvent"("closedAt");
