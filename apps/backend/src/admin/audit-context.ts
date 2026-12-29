/** Подробности действия для журнала: обработчик кладёт их в запрос, AdminAuditInterceptor записывает. */
export type AuditDetails = {
  action?: string;
  targetType?: string;
  targetId?: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
};

export type AuditedRequest = { adminAudit?: AuditDetails; headers: Record<string, unknown> };

export function auditDetails(req: object, details: AuditDetails) {
  const r = req as AuditedRequest;
  r.adminAudit = { ...r.adminAudit, ...details };
}

export const REASON_HEADER = 'x-admin-reason';

/** Причина из заголовка (encodeURIComponent: заголовки не принимают кириллицу) - тела запросов не меняются. */
export function reasonFrom(req: { headers?: Record<string, unknown> }): string {
  const raw = req.headers?.[REASON_HEADER];
  if (typeof raw !== 'string') return '';
  try {
    return decodeURIComponent(raw).trim().slice(0, 300);
  } catch {
    return '';
  }
}
