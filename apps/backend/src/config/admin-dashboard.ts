/**
 * Только для первичной инициализации: пока в БД нет ни одного Super Admin, роль получают эти логины
 * (или ADMIN_BOOTSTRAP_USER_ID). Права всегда проверяются по ролям в БД (userId), а не по логину.
 */
export const ADMIN_DASHBOARD_USERNAMES = new Set(['neskai']);
