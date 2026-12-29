-- Super Admin переезжает из списка логинов в роли по userId: назначаем действующим администраторам
INSERT INTO "AdminRoleAssignment" ("userId", "role", "grantedById", "updatedAt")
SELECT "id", 'super_admin', 'migration', CURRENT_TIMESTAMP FROM "User" WHERE lower("username") = 'neskai'
ON CONFLICT ("userId") DO UPDATE SET "role" = 'super_admin', "grantedById" = 'migration', "updatedAt" = CURRENT_TIMESTAMP;

-- Последнего Super Admin нельзя понизить или удалить (в том числе каскадом при удалении аккаунта)
CREATE FUNCTION admin_keep_last_super() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD."role" = 'super_admin' AND (TG_OP = 'DELETE' OR NEW."role" <> 'super_admin') THEN
        PERFORM pg_advisory_xact_lock(hashtext('admin-last-super'));
        IF NOT EXISTS (SELECT 1 FROM "AdminRoleAssignment" WHERE "role" = 'super_admin' AND "userId" <> OLD."userId") THEN
            RAISE EXCEPTION 'last_super_admin';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER "AdminRoleAssignment_keep_super" BEFORE UPDATE OR DELETE ON "AdminRoleAssignment" FOR EACH ROW EXECUTE FUNCTION admin_keep_last_super();

-- История фоновых процессов переживает перезапуск
CREATE TABLE "BackgroundTaskState" (
    "id" VARCHAR(64) NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "successes" INTEGER NOT NULL DEFAULT 0,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lastRunAt" TIMESTAMP(3),
    "lastDurationMs" INTEGER,
    "lastOk" BOOLEAN,
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" VARCHAR(80),
    "lastErrorAt" TIMESTAMP(3),
    CONSTRAINT "BackgroundTaskState_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BackgroundTaskRun" (
    "id" SERIAL NOT NULL,
    "taskId" VARCHAR(64) NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" VARCHAR(80),
    "trigger" VARCHAR(8) NOT NULL,
    CONSTRAINT "BackgroundTaskRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BackgroundTaskRun_taskId_at_idx" ON "BackgroundTaskRun"("taskId", "at" DESC);
CREATE INDEX "BackgroundTaskRun_at_idx" ON "BackgroundTaskRun"("at");
