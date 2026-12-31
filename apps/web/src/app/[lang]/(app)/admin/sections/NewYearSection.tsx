"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { DESIGNS, type EventApi, type EventState, type Kind, type Layout, type MyItem, type Stats, type TreeItem } from "@/lib/newYear";
import { hubFetch } from "@/lib/queries/adminHubQueries";
import { Badge, Card, Person, QueryState, Stat, cx } from "../hub/ui";
import s from "../hub/hub.module.scss";

const Scene = dynamic(() => import("@/components/NewYear/Scene"), { ssr: false });

type Overview = {
  enabled: boolean;
  startsAt: string;
  greetingAt: string;
  endsAt: string;
  phase: EventState["phase"];
  layout: Layout;
  stats: Stats;
  wishes: { id: string; wish: string; hidden: boolean; reports: number; user: { id: string; username: string; nickname: string | null; avatarUrl: string | null } }[];
};
type Mode = "before" | "lastTen" | "after";

const KEY = ["admin-hub", "new-year"] as const;
const FIELDS = ["startsAt", "greetingAt", "endsAt"] as const;

/** Значение для datetime-local во времени администратора. */
const local = (iso: string) => new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Предпросмотр: те же сцена и каталог, но всё остаётся в браузере, расписание не меняется. */
function Preview({ mode, layout, onClose }: { mode: Mode; layout: Layout; onClose: () => void }) {
  const [items, setItems] = useState<MyItem[]>([]);
  const [state] = useState<EventState>(() => {
    const now = Date.now();
    const greetingAt = now + (mode === "before" ? 3 * 3_600_000 : mode === "lastTen" ? 14_000 : -1000);
    return {
      serverNow: new Date(now).toISOString(),
      phase: "live",
      startsAt: new Date(now - 3_600_000).toISOString(),
      greetingAt: new Date(greetingAt).toISOString(),
      endsAt: new Date(now + 86_400_000).toISOString(),
      me: null,
      stats: { participants: 128, toys: 0, gifts: 0, garlands: 0, wishes: 0 },
      layout,
      offset: 0,
    };
  });
  const [others] = useState<TreeItem[]>(() =>
    (["toy", "gift", "garland"] as Kind[]).flatMap((kind) =>
      Array.from({ length: kind === "toy" ? 60 : 8 }, (_, i) => ({
        id: `demo-${kind}-${i}`,
        kind,
        design: DESIGNS[kind][i % DESIGNS[kind].length],
        zone: 0,
        spot: (i * 37) % layout[kind].length,
        wish: false,
      })).filter((item, i, list) => list.findIndex((x) => x.spot === item.spot) === i),
    ),
  );

  const api: EventApi = {
    place: async (p) => {
      const taken = new Set([...others, ...items].filter((i) => i.kind === p.kind).map((i) => i.spot));
      const current = items.find((i) => i.kind === p.kind && i.slot === p.slot);
      const free = layout[p.kind].map((at, spot) => ({ ...at, spot })).filter((at) => !taken.has(at.spot));
      const near = p.x === undefined ? free[Math.floor(Math.random() * free.length)] : free.sort((a, b) => Math.hypot(a.x - p.x!, a.y - p.y!) - Math.hypot(b.x - p.x!, b.y - p.y!))[0];
      const text = p.wish ?? current?.text ?? "";
      return { id: current?.id ?? `mine-${p.kind}-${p.slot}`, kind: p.kind, slot: p.slot, design: p.design, zone: 0, spot: current && p.x === undefined ? current.spot : near.spot, wish: Boolean(text), text, hidden: false };
    },
    item: async (id) => ({ mine: id.startsWith("mine"), slot: null, wish: "", owner: null }),
    wishes: async () => ({ nextCursor: null, wishes: [] }),
    report: async () => {},
    updateMe: async () => {},
  };

  return (
    <Scene
      state={state}
      me={{ showName: false, seenIntro: true, seenGreeting: false, items }}
      items={[...others, ...items]}
      api={api}
      onPlaced={(item) => setItems((list) => [...list.filter((i) => i.id !== item.id), item])}
      onClose={onClose}
    />
  );
}

export default function NewYearSection() {
  const t = useTranslations("adminHub.newYear");
  const qc = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => hubFetch<Overview>("/admin/new-year"), refetchInterval: 30_000 });
  const [draft, setDraft] = useState<Partial<Record<(typeof FIELDS)[number], string>>>({});
  const [preview, setPreview] = useState<Mode | null>(null);
  const invalidate = () => qc.invalidateQueries({ queryKey: KEY });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => hubFetch("/admin/new-year", { method: "PATCH", body }),
    onSuccess: () => setDraft({}),
    onSettled: invalidate,
  });
  const hide = useMutation({ mutationFn: (v: { id: string; hidden: boolean }) => hubFetch(`/admin/new-year/items/${v.id}`, { method: "PATCH", body: { hidden: v.hidden } }), onSettled: invalidate });
  const remove = useMutation({ mutationFn: (id: string) => hubFetch(`/admin/new-year/items/${id}`, { method: "DELETE" }), onSettled: invalidate });
  const data = query.data;

  return (
    <>
      <QueryState loading={query.isLoading} error={query.isError} onRetry={() => void query.refetch()} />
      {data ? (
        <>
          <div className={s.statGrid}>
            <Stat label={t("participants")} value={data.stats.participants} />
            <Stat label={t("toys")} value={data.stats.toys} />
            <Stat label={t("gifts")} value={data.stats.gifts} />
            <Stat label={t("garlands")} value={data.stats.garlands} />
            <Stat label={t("wishes")} value={data.stats.wishes} />
          </div>

          <Card title={t("schedule")} actions={<Badge tone="accent">{t(`phases.${data.phase}`)}</Badge>}>
            <p className={cx(s.small, s.muted)}>{t("scheduleHint")}</p>
            <div className={s.toolbar}>
              {FIELDS.map((field) => (
                <label key={field} className={s.field}>
                  <span>{t(field)}</span>
                  <input type="datetime-local" className={s.input} value={draft[field] ?? local(data[field])} onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))} />
                </label>
              ))}
            </div>
            <div className={s.row}>
              <button
                type="button"
                className={cx(s.btn, s.btnPrimary)}
                disabled={save.isPending || !Object.values(draft).some(Boolean)}
                onClick={() => save.mutate(Object.fromEntries(Object.entries(draft).filter(([, v]) => v).map(([k, v]) => [k, new Date(v).toISOString()])))}
              >
                {t("save")}
              </button>
              <button type="button" className={s.btn} disabled={save.isPending} onClick={() => save.mutate({ enabled: !data.enabled })}>
                {t(data.enabled ? "disable" : "enable")}
              </button>
            </div>
            {save.isError ? <p className={s.errText}>{t("failed")}</p> : null}
          </Card>

          <Card title={t("preview")}>
            <p className={cx(s.small, s.muted)}>{t("previewHint")}</p>
            <div className={s.row}>
              {(["before", "lastTen", "after"] as const).map((mode) => (
                <button key={mode} type="button" className={s.btn} onClick={() => setPreview(mode)}>
                  {t(`modes.${mode}`)}
                </button>
              ))}
            </div>
          </Card>

          <Card title={t("moderation")}>
            {!data.wishes.length ? <p className={s.muted}>{t("noWishes")}</p> : null}
            {data.wishes.map((w) => (
              <div key={w.id} style={{ borderTop: "1px solid color-mix(in srgb, currentColor 12%, transparent)", padding: "10px 0" }}>
                <div className={s.row}>
                  <Person id={w.user.id} name={w.user.nickname || w.user.username} handle={w.user.username} avatarUrl={w.user.avatarUrl} />
                  {w.reports ? <Badge tone="accent">{t("reports", { count: w.reports })}</Badge> : null}
                  {w.hidden ? <Badge tone="accent">{t("hidden")}</Badge> : null}
                </div>
                <p style={{ margin: "8px 0", overflowWrap: "anywhere" }}>{w.wish}</p>
                <div className={s.row}>
                  <button type="button" className={cx(s.btn, s.btnSm)} disabled={hide.isPending} onClick={() => hide.mutate({ id: w.id, hidden: !w.hidden })}>
                    {t(w.hidden ? "show" : "hide")}
                  </button>
                  <button type="button" className={cx(s.btn, s.btnSm)} disabled={remove.isPending} onClick={() => window.confirm(t("confirmRemove")) && remove.mutate(w.id)}>
                    {t("remove")}
                  </button>
                </div>
              </div>
            ))}
          </Card>
        </>
      ) : null}
      {preview && data ? <Preview mode={preview} layout={data.layout} onClose={() => setPreview(null)} /> : null}
    </>
  );
}
