-- Роли сотрудников админки
CREATE TABLE "AdminRoleAssignment" (
    "userId" TEXT NOT NULL,
    "role" VARCHAR(16) NOT NULL,
    "grantedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdminRoleAssignment_pkey" PRIMARY KEY ("userId")
);
ALTER TABLE "AdminRoleAssignment" ADD CONSTRAINT "AdminRoleAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Расширенный журнал аудита (только новые необязательные колонки: старые строки не меняются)
ALTER TABLE "AdminAuditLog"
    ADD COLUMN "action" VARCHAR(80),
    ADD COLUMN "targetType" VARCHAR(32),
    ADD COLUMN "targetId" VARCHAR(64),
    ADD COLUMN "before" JSONB,
    ADD COLUMN "after" JSONB,
    ADD COLUMN "reason" VARCHAR(300);
CREATE INDEX "AdminAuditLog_targetId_idx" ON "AdminAuditLog"("targetId");

-- Журнал только дополняется: изменить или удалить запись нельзя из приложения
CREATE FUNCTION admin_audit_log_readonly() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'AdminAuditLog is append-only';
END;
$$;
CREATE TRIGGER "AdminAuditLog_readonly" BEFORE UPDATE OR DELETE ON "AdminAuditLog" FOR EACH ROW EXECUTE FUNCTION admin_audit_log_readonly();
CREATE TRIGGER "AdminAuditLog_no_truncate" BEFORE TRUNCATE ON "AdminAuditLog" FOR EACH STATEMENT EXECUTE FUNCTION admin_audit_log_readonly();
