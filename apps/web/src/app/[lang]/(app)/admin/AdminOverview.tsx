"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, CircleHelp, ClipboardCopy, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { adminOverviewQueryOptions, adminServerQueryOptions, type AdminLevel, type AdminMaybe, type AdminOverview, type AdminServerStatus, type AdminUnavailable } from "@/lib/queries/adminQueries";
import { BLOCK_HELP, BLOCK_TITLES, GLOSSARY, METRIC_HELP, VERDICT_TEXT, queryName, type Help } from "./adminTexts";
import styles from "./admin.module.scss";

const isNa = (v: unknown): v is AdminUnavailable => !!v && typeof v === "object" && (v as AdminUnavailable).available === false;

function uptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} д ${h} ч` : h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}
const fmtMb = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} ГБ` : `${Math.round(mb)} МБ`);
const high = (v: number | null | undefined, t?: { warn: number; bad: number }): AdminLevel | undefined => (v == null || !t ? undefined : v >= t.bad ? "bad" : v >= t.warn ? "warn" : "ok");
const low = (v: number | null | undefined, t?: { warn: number; bad: number }): AdminLevel | undefined => (v == null || !t ? undefined : v <= t.bad ? "bad" : v <= t.warn ? "warn" : "ok");

/** Кнопка «?» и раскрывающийся блок с тремя короткими пунктами «Что это / Что нормально / Что делать, если плохо». Кнопку и блок можно разнести по вёрстке. */
function useHelp(help: Help, label: string) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = (
    <button type="button" className={styles.ovHelpBtn} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={id} aria-label={`Что это: ${label}`}>
      <CircleHelp size={14} aria-hidden />
    </button>
  );
  const panel = open ? (
    <div id={id} className={styles.ovHelp} role="note">
      <p><b>Что это.</b> {help.what}</p>
      <p><b>Что нормально.</b> {help.normal}</p>
      {help.bad !== "—" ? <p><b>Что делать, если плохо.</b> {help.bad}</p> : null}
    </div>
  ) : null;
  return { button, panel };
}

function Metric({ label, value, sub, level, help, na }: { label: string; value: string; sub?: string; level?: AdminLevel; help: Help; na?: string }) {
  const h = useHelp(help, label);
  return (
    <div className={styles.stat}>
      <div className={styles.statLabel}>
        {level ? <span className={`${styles.dot} ${styles[`dot_${level}`]}`} aria-hidden /> : null}
        <span className={styles.ovLabelText}>{label}</span>
        {h.button}
      </div>
      <div className={styles.statValue}>{na ? "недоступно" : value}</div>
      {na ? <div className={styles.statSub}>{na}</div> : sub ? <div className={styles.statSub}>{sub}</div> : null}
      {h.panel}
    </div>
  );
}

/** Метрика из источника, который может быть недоступен: причина показывается вместо значения. */
function MaybeMetric<T>({ label, src, help, render }: { label: string; src: AdminMaybe<T> | AdminUnavailable; help: Help; render: (v: T) => { value: string; sub?: string; level?: AdminLevel } }) {
  if (isNa(src)) return <Metric label={label} value="" help={help} na={src.reason} />;
  return <Metric label={label} help={help} {...render(src as T)} />;
}

function Block({ id, defaultOpen = true, children }: { id: keyof typeof BLOCK_TITLES; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const h = useHelp(BLOCK_HELP[id], BLOCK_TITLES[id]);
  return (
    <section className={styles.procSection}>
      <div className={styles.ovBlockHead}>
        <button type="button" className={styles.procToggle} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <h2 className={styles.procHeading}>{BLOCK_TITLES[id]}</h2>
          <ChevronDown size={16} aria-hidden className={`${styles.procChevron} ${open ? "" : styles.procChevronCollapsed}`} />
        </button>
        {h.button}
      </div>
      {h.panel}
      {open ? children : null}
    </section>
  );
}

function QueryList({ rows, kind }: { rows: { label: string; count: number; avgMs: number; totalMs?: number }[]; kind: "count" | "time" }) {
  if (!rows.length) return <p className={styles.metaSmall}>За последние 5 минут запросов не было</p>;
  return (
    <ul className={styles.ovQueries}>
      {rows.map((r) => (
        <li key={r.label}>
          <span className={styles.ovQName}>{queryName(r.label)}</span>
          <span className={styles.metaSmall}>
            {r.label} · {r.count} шт · {kind === "time" ? `${((r.totalMs ?? 0) / 1000).toFixed(1)} с суммарно · ` : ""}в среднем {r.avgMs.toFixed(1)} мс
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Текст для вставки в чат с Claude: цифры и статус без секретов и личных данных. */
export function buildReport(o: AdminOverview, srv?: AdminServerStatus | null): string {
  const na = (v: unknown, f: () => string) => (isNa(v) ? `недоступно (${v.reason})` : f());
  const L: string[] = [];
  L.push(`Отчёт админки ChristApp, ${new Date(o.generatedAt).toLocaleString("ru-RU")}`);
  L.push(`ВЕРДИКТ: ${VERDICT_TEXT[o.verdict.level]}`);
  for (const r of o.verdict.reasons) L.push(`- [${r.level === "bad" ? "красный" : "жёлтый"}] ${r.text}`);
  L.push("", "СЕРВЕР");
  L.push(`Процессор: ${o.server.cpu.loadPct}% (нагрузка ${o.server.cpu.load1}, ядер ${o.server.cpu.cores}); процесс Node ${o.server.cpu.processPct ?? "?"}%`);
  L.push(`Память (${o.server.memory.scope === "container" ? "контейнер" : "сервер"}): ${fmtMb(o.server.memory.usedMb)} из ${fmtMb(o.server.memory.totalMb)} (${o.server.memory.usedPct ?? "?"}%); процесс ${fmtMb(o.server.memory.processRssMb)}`);
  L.push(`Диск: ${na(o.server.disk, () => { const d = o.server.disk as { usedGb: number; totalGb: number; usedPct: number }; return `${d.usedGb} из ${d.totalGb} ГБ (${d.usedPct}%)`; })}`);
  L.push(`Сеть: ${na(o.server.net, () => { const n = o.server.net as { rxKbps: number; txKbps: number }; return `↓${n.rxKbps} КБ/с ↑${n.txKbps} КБ/с`; })}`);
  L.push(`Работает: ${uptime(o.server.uptimeSec)}; Node ${o.server.nodeVersion}; подвисание p99: ${o.server.loopLagP99Ms ?? "?"} мс`);
  L.push(`Версия: ${o.server.app.version ?? "?"}, коммит ${o.server.app.commit ?? "недоступно"}`);
  L.push("", "БАЗА ДАННЫХ");
  L.push(`Отвечает: ${o.db.ok ? "да" : "НЕТ"}; отклик ${o.db.rtt ? `${o.db.rtt.medianMs} мс (p95 ${o.db.rtt.p95Ms})` : "не измерялся"}; запросов/с: ${o.db.qps}`);
  L.push(`Подключения: ${na(o.db.connections, () => { const c = o.db.connections as { used: number; max: number }; return `${c.used} из ${c.max}`; })}; пул приложения ${o.db.pool.total}/${o.db.pool.max}, ожидают ${o.db.pool.waiting}`);
  L.push(`Размер: ${na(o.db.size, () => fmtMb((o.db.size as { mb: number }).mb))}; кэш: ${na(o.db.cacheHitPct, () => `${o.db.cacheHitPct}%`)}`);
  L.push(`Долгие/заблокированные запросы: ${na(o.db.activity, () => { const a = o.db.activity as { longQueries: number; blockedQueries: number }; return `${a.longQueries}/${a.blockedQueries}`; })}`);
  if (!isNa(o.db.tables)) L.push(`Крупнейшие таблицы: ${(o.db.tables as { items: { name: string; mb: number }[] }).items.slice(0, 5).map((t) => `${t.name} ${fmtMb(t.mb)}`).join(", ")}`);
  L.push("Топ запросов по частоте (5 мин): " + (o.db.queries.byCount.slice(0, 5).map((q) => `${q.label} ×${q.count}`).join("; ") || "нет"));
  L.push("Топ по суммарному времени: " + (o.db.queries.byTime.slice(0, 5).map((q) => `${q.label} ${((q.totalMs ?? 0) / 1000).toFixed(1)}с`).join("; ") || "нет"));
  if (srv) {
    L.push("", "РЕАЛТАЙМ");
    L.push(`Сокетов ${srv.realtime.connectedSockets}, онлайн ${srv.realtime.onlineUsers}, комнат ${srv.realtime.activeRooms}; пользователей ${srv.users.total}, активных ${srv.users.active}`);
    if (srv.flock?.arenas?.length) L.push("ОТАРА: " + srv.flock.arenas.map((a) => `арена ${a.id}: людей ${a.humans}, ботов ${a.bots}/${a.botsTarget}${a.load ? `, опоздание тика ${a.load.lateMs} мс` : ""}`).join("; "));
  }
  L.push("", "УВЕДОМЛЕНИЯ");
  const sub = o.push.subscriptions;
  L.push(`Подписок: ${na(sub, () => String((sub as { total: number }).total))}`);
  for (const [k, s] of Object.entries(o.push.stats)) L.push(`${k}: отправлено ${s.sent}, ошибок ${s.failed}, недействительных ${s.removed}`);
  L.push("", `ОШИБКИ СЕРВЕРА: за час ${o.errors.lastHour}, за сутки ${o.errors.last24h}`);
  for (const e of o.errors.recent.slice(0, 5)) L.push(`- ${new Date(e.at).toLocaleTimeString("ru-RU")} ${e.status} ${e.route} (${e.kind})`);
  L.push("", "РЕЗЕРВНЫЕ КОПИИ: " + (!o.backups.checked ? `не проверяются (${o.backups.reason})` : o.backups.found ? `последняя ${o.backups.ageHours} ч назад, ${fmtMb(o.backups.sizeMb)}` : "не найдено"));
  return L.join("\n");
}

export default function AdminOverviewPanel({ active }: { active: boolean }) {
  const q = useQuery(adminOverviewQueryOptions(active));
  const srvQ = useQuery(adminServerQueryOptions(active));
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const o = q.data;
  const srv = srvQ.data;

  if (!o) return <p className={styles.metaSmall}>{q.isError ? "Не удалось загрузить обзор (проверьте, что вы вошли как администратор)" : "Загрузка…"}</p>;
  const th = o.thresholds;
  const s = o.server;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildReport(o, srv));
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    window.setTimeout(() => setCopied(null), 2500);
  };

  const push = o.push;
  const pushRows = Object.entries(push.stats);
  const sent = pushRows.reduce((a, [, v]) => a + v.sent, 0);
  const failed = pushRows.reduce((a, [, v]) => a + v.failed, 0);
  const removed = pushRows.reduce((a, [, v]) => a + v.removed, 0);

  return (
    <div className={styles.procRoot}>
      <div className={`${styles.ovVerdict} ${styles[`ovVerdict_${o.verdict.level}`]}`} role="status">
        <div className={styles.ovVerdictTop}>
          <strong className={styles.ovVerdictTitle}>{VERDICT_TEXT[o.verdict.level]}</strong>
          <button type="button" className={styles.ovCopy} onClick={() => void copy()}>
            {copied === "ok" ? <Check size={14} aria-hidden /> : <ClipboardCopy size={14} aria-hidden />}
            {copied === "ok" ? "Скопировано" : copied === "fail" ? "Не удалось скопировать" : "Скопировать отчёт для Claude"}
          </button>
        </div>
        {o.verdict.reasons.length ? (
          <ul className={styles.ovReasons}>
            {o.verdict.reasons.map((r) => (
              <li key={r.text}><span className={`${styles.dot} ${styles[`dot_${r.level}`]}`} aria-hidden /> {r.text}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.metaSmall}>Все показатели в пределах нормы. Обновлено {new Date(o.generatedAt).toLocaleTimeString("ru-RU")}.</p>
        )}
      </div>

      <Block id="server">
        <div className={styles.statGrid}>
          <Metric label="Процессор" value={`${s.cpu.loadPct}%`} sub={`ядер: ${s.cpu.cores}; сам процесс приложения ${s.cpu.processPct ?? "?"}%`} level={high(s.cpu.loadPct, th.cpuLoadPct)} help={METRIC_HELP.cpu} />
          <Metric label="Оперативная память" value={`${fmtMb(s.memory.usedMb)} из ${fmtMb(s.memory.totalMb)}`} sub={`${s.memory.usedPct ?? "?"}% · приложение занимает ${fmtMb(s.memory.processRssMb)}`} level={high(s.memory.usedPct, th.memoryPct)} help={METRIC_HELP.memory} />
          <MaybeMetric label="Диск" src={s.disk} help={METRIC_HELP.disk} render={(d) => ({ value: `${d.usedGb} из ${d.totalGb} ГБ`, sub: `занято ${d.usedPct}%`, level: high(d.usedPct, th.diskPct) })} />
          <Metric label="Время работы" value={uptime(s.uptimeSec)} sub={`с ${new Date(s.app.startedAt).toLocaleString("ru-RU")}`} help={METRIC_HELP.uptime} />
          <MaybeMetric label="Сеть" src={s.net} help={METRIC_HELP.net} render={(n) => ({ value: `↓${n.rxKbps} ↑${n.txKbps} КБ/с`, sub: `всего с запуска: ↓${fmtMb(n.rxTotalMb)} ↑${fmtMb(n.txTotalMb)}` })} />
          <Metric label="Подвисание сервера" value={s.loopLagP99Ms == null ? "—" : `${s.loopLagP99Ms} мс`} level={high(s.loopLagP99Ms, th.loopLagP99Ms)} help={METRIC_HELP.loop} />
          <Metric label="Версия приложения" value={s.app.version ?? "—"} sub={`Node ${s.nodeVersion}${s.app.commit ? ` · коммит ${s.app.commit}` : " · коммит недоступен: не передан при сборке"}${s.app.builtAt ? ` · собрано ${s.app.builtAt}` : ""}`} help={METRIC_HELP.version} />
        </div>
      </Block>

      <Block id="db">
        <div className={styles.statGrid}>
          <MaybeMetric label="Подключения к базе" src={o.db.connections} help={METRIC_HELP.connections} render={(c) => ({ value: `${c.used} из ${c.max}`, sub: `занято ${c.usedPct}%; пул приложения ${o.db.pool.total}/${o.db.pool.max}, ждут ${o.db.pool.waiting}`, level: high(c.usedPct, th.dbConnectionsPct) })} />
          <MaybeMetric label="Размер базы" src={o.db.size} help={METRIC_HELP.dbsize} render={(d) => ({ value: fmtMb(d.mb), sub: isNa(o.db.tables) ? undefined : (o.db.tables as { items: { name: string; mb: number }[] }).items.slice(0, 3).map((t) => `${t.name} ${fmtMb(t.mb)}`).join(" · ") })} />
          <MaybeMetric label="Кэш базы" src={isNa(o.db.cacheHitPct) ? o.db.cacheHitPct : ({ available: true, v: o.db.cacheHitPct } as unknown as AdminMaybe<{ v: number }>)} help={METRIC_HELP.cache} render={(c) => ({ value: `${c.v}%`, level: low(c.v, th.dbCacheHitPct) })} />
          <MaybeMetric label="Долгие запросы и блокировки" src={o.db.activity} help={METRIC_HELP.longq} render={(a) => ({ value: `${a.longQueries} долгих · ${a.blockedQueries} ждут`, level: high(Math.max(a.longQueries, a.blockedQueries), { warn: 1, bad: 3 }) })} />
          <Metric label="Отклик базы (RTT)" value={o.db.rtt ? `${o.db.rtt.medianMs} мс` : "не измерялся"} sub={o.db.rtt ? `p95 ${o.db.rtt.p95Ms} мс` : "замер — кнопка во вкладке «Процессы»"} level={high(o.db.rtt?.medianMs, th.dbRttMs)} help={METRIC_HELP.rtt} />
          <Metric label="Запросов в секунду" value={String(o.db.qps)} sub="в среднем за 5 минут" help={METRIC_HELP.qps} />
          <MaybeMetric label="Подробная статистика запросов" src={isNa(o.db.pgStatStatements) ? o.db.pgStatStatements : ({ available: true, v: o.db.pgStatStatements } as unknown as AdminMaybe<{ v: boolean }>)} help={METRIC_HELP.pgss} render={(p) => ({ value: p.v ? "включена" : "выключена" })} />
        </div>
      </Block>

      <Block id="queries" defaultOpen={false}>
        <h3 className={styles.procSubheading}>Чаще всего (за 5 минут)</h3>
        <QueryList rows={o.db.queries.byCount} kind="count" />
        <h3 className={styles.procSubheading}>Дольше всего в сумме</h3>
        <QueryList rows={o.db.queries.byTime} kind="time" />
      </Block>

      <Block id="realtime" defaultOpen={false}>
        {srv ? (
          <div className={styles.statGrid}>
            <Metric label="Сокетов" value={String(srv.realtime.connectedSockets)} sub="живых соединений (у человека бывает несколько)" help={METRIC_HELP.sockets} />
            <Metric label="Онлайн (приложение открыто)" value={String(srv.realtime.onlineUsers)} sub="свёрнутое приложение не считается" help={METRIC_HELP.online} />
            <Metric label="Активных комнат" value={String(srv.realtime.activeRooms)} sub="чатов и игр с подключёнными людьми" help={METRIC_HELP.sockets} />
            <Metric label="Пользователи" value={`${srv.users.active} активных из ${srv.users.total}`} help={METRIC_HELP.users} />
          </div>
        ) : (
          <p className={styles.metaSmall}>Загрузка…</p>
        )}
      </Block>

      <Block id="flock" defaultOpen={false}>
        {!srv?.flock?.arenas?.length ? (
          <p className={styles.metaSmall}>Сейчас нет активных арен</p>
        ) : (
          <div className={styles.statGrid}>
            {srv.flock.arenas.map((a) => (
              <Metric key={a.id} label={`Арена ${a.id}`} value={`${a.humans} игроков · ${a.bots} ботов`} sub={`ботов по плану ${a.botsTarget}${a.botsLoadCap != null ? `, лимит по нагрузке ${a.botsLoadCap}` : ""}; ${a.hz} тик/с${a.load ? `, опоздание тика ${a.load.lateMs} мс` : ""}${a.mapId != null ? `; карта №${a.mapId}` : ""}`} level={a.load ? high(a.load.lateMs, { warn: 20, bad: 50 }) : undefined} help={BLOCK_HELP.flock} />
            ))}
          </div>
        )}
        <p className={styles.metaSmall}>Решения регулятора ботов и смена карт — во вкладке «Процессы».</p>
      </Block>

      <Block id="push" defaultOpen={false}>
        <div className={styles.statGrid}>
          <MaybeMetric label="Подписок на уведомления" src={push.subscriptions} help={METRIC_HELP.pushSubs} render={(p) => ({ value: String(p.total), sub: "устройств" })} />
          <Metric label="Отправлено с запуска сервера" value={`${sent} дошло · ${failed} не дошло`} sub={`недействительных подписок удалено: ${removed}`} level={sent + failed >= 20 ? high((failed / (sent + failed)) * 100, th.pushFailPct) : undefined} help={METRIC_HELP.pushSent} />
          <Metric label="Фоновые задачи" value="" na={o.tasks.reason} help={METRIC_HELP.tasks} />
        </div>
      </Block>

      <Block id="errors" defaultOpen={false}>
        <div className={styles.statGrid}>
          <Metric label="Ошибок за час" value={String(o.errors.lastHour)} sub={`за сутки: ${o.errors.last24h}`} level={high(o.errors.lastHour, th.errorsLastHour)} help={METRIC_HELP.errors} />
        </div>
        {o.errors.recent.length ? (
          <ul className={styles.metaSmall}>
            {o.errors.recent.map((e) => (
              <li key={`${e.at}-${e.route}`}>{new Date(e.at).toLocaleTimeString("ru-RU")} · {e.status} · {e.route} · {e.kind}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.metaSmall}>Серверных ошибок с запуска не было (после перезапуска список пуст)</p>
        )}
      </Block>

      <Block id="backups" defaultOpen={false}>
        <div className={styles.statGrid}>
          {!o.backups.checked ? (
            <Metric label="Резервная копия" value="" level="warn" na={`Резервное копирование не найдено. ${o.backups.reason}. Без копий при поломке базы данные не вернуть.`} help={METRIC_HELP.backups} />
          ) : !o.backups.found ? (
            <Metric label="Резервная копия" value="не найдена" level="warn" sub="Папка с копиями пуста: при поломке базы данные не вернуть" help={METRIC_HELP.backups} />
          ) : (
            <Metric label="Последняя резервная копия" value={`${o.backups.ageHours} ч назад`} sub={`размер ${fmtMb(o.backups.sizeMb)}`} level={high(o.backups.ageHours, th.backupAgeHours)} help={METRIC_HELP.backups} />
          )}
        </div>
      </Block>

      <Block id="glossary" defaultOpen={false}>
        <dl className={styles.ovGlossary}>
          {GLOSSARY.map((g) => (
            <div key={g.term}>
              <dt>{g.term}</dt>
              <dd>{g.text}</dd>
            </div>
          ))}
        </dl>
      </Block>
    </div>
  );
}
