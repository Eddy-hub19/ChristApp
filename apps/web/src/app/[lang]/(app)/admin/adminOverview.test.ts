import { describe, expect, it } from "vitest";
import { buildReport } from "./AdminOverview";
import { BLOCK_HELP, GLOSSARY, METRIC_HELP, queryName } from "./adminTexts";
import type { AdminOverview } from "@/lib/queries/adminQueries";

const base = (over: Partial<AdminOverview> = {}): AdminOverview => ({
  generatedAt: "2026-12-10T16:00:00.000Z",
  verdict: { level: "bad", headline: "Есть проблема", reasons: [{ level: "bad", text: "Диск заполнен на 91%: скоро закончится место" }] },
  thresholds: {},
  server: { cpu: { loadPct: 18.5, load1: 0.37, cores: 2, processPct: 3 }, memory: { usedMb: 910, totalMb: 2048, usedPct: 44.4, processRssMb: 240, heapUsedMb: 90, scope: "container" }, disk: { available: false, reason: "нет доступа" }, net: { available: true, rxKbps: 1, txKbps: 2, rxTotalMb: 3, txTotalMb: 4 }, uptimeSec: 90000, nodeVersion: "v22", loopLagP99Ms: 4, app: { version: "0.1.0", commit: null, builtAt: null, startedAt: "2026-12-01T00:00:00.000Z" } },
  db: { ok: true, pool: { total: 3, idle: 2, waiting: 0, max: 10 }, connections: { available: true, used: 8, max: 100, usedPct: 8 }, size: { available: true, mb: 412 }, tables: { available: true, items: [{ name: "Message", mb: 180 }] }, cacheHitPct: 99.2, activity: { available: false, reason: "таймаут" }, pgStatStatements: false, qps: 1.4, queries: { windowSec: 300, byCount: [{ label: "UPDATE PushSubscription", count: 2001, perSec: 6.7, avgMs: 2 }], byTime: [] }, rtt: { medianMs: 0.2, p95Ms: 0.3, samples: 50 } },
  push: { stats: { flockInvite: { sent: 3, failed: 1, removed: 1, retried: 0, errors: { "410": 1 } } }, subscriptions: { available: true, total: 118 } },
  tasks: { available: false, reason: "нет списка" },
  errors: { lastHour: 1, last24h: 3, recent: [{ at: 1_700_000_000_000, status: 500, route: "GET /api/members/:id", kind: "TypeError" }] },
  backups: { checked: false, reason: "BACKUP_DIR не задана" },
  ...over,
});

describe("отчёт для Claude", () => {
  it("собирается при недоступных источниках и содержит вердикт, причины и цифры", () => {
    const text = buildReport(base(), { realtime: { connectedSockets: 3, onlineUsers: 1, activeRooms: 4 }, users: { total: 118, active: 85 }, flock: { arenas: [] } } as never);
    expect(text).toContain("ВЕРДИКТ: Есть проблема");
    expect(text).toContain("Диск заполнен на 91%");
    expect(text).toContain("Диск: недоступно (нет доступа)");
    expect(text).toContain("UPDATE PushSubscription ×2001");
    expect(text).toContain("Сокетов 3, онлайн 1");
    expect(text).toContain("не проверяются");
    expect(text).not.toContain("[object");
  });

  it("не содержит ничего похожего на секреты, адреса и email", () => {
    const text = buildReport(base());
    expect(text).not.toMatch(/https?:\/\//);
    expect(text).not.toMatch(/@\w+\./);
    expect(text).not.toMatch(/postgres(ql)?:/i);
  });
});

describe("тексты", () => {
  it("у каждого показателя три пункта: что это, норма, что делать", () => {
    for (const [k, h] of [...Object.entries(METRIC_HELP), ...Object.entries(BLOCK_HELP)]) {
      expect(h.what.length, k).toBeGreaterThan(10);
      expect(h.normal.length, k).toBeGreaterThan(0);
      expect(h.bad.length, k).toBeGreaterThan(0);
    }
  });

  it("словарь по алфавиту и содержит ключевые термины", () => {
    const terms = GLOSSARY.map((g) => g.term);
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, "ru")));
    for (const t of ["Сокет", "Тик", "RTT", "p95", "Кэш-хит", "Блокировка", "Пул подключений", "Бот-регулятор", "Подписка на пуши"]) expect(terms).toContain(t);
  });

  it("понятные названия запросов", () => {
    expect(queryName("UPDATE PushSubscription")).toBe("Обновление подписок на уведомления");
    expect(queryName("SELECT Unknown")).toContain("Без описания");
  });
});
