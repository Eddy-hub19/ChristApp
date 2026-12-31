"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { setAdminFlockNextMap, type AdminFlockMaps, type AdminProcesses } from "@/lib/queries/adminQueries";
import AdminFrostValley from "./AdminFrostValley";
import { cx } from "./hub/ui";
import s from "./hub/hub.module.scss";

/** Номер = id карты на сервере. Выбирать можно только зимние карты (как в лобби игры). */
const MAP_KEYS = ["meadow", "grove", "frost", "volcano", "lake", "night", "sky", "coliseum", "candy", "treasure", "terraces", "terraces", "swamp", "snowvillage", "bethlehem", "snowfight", "frostvalley"] as const;
const NIGHT_ID = 5;
const WINTER_MAP_IDS = new Set([2, 13, 14, 16]);
const PICKABLE_MAPS = MAP_KEYS.map((k, id) => ({ k, id })).filter((m) => WINTER_MAP_IDS.has(m.id));

type Arena = Pick<AdminProcesses["games"]["flock"]["arenas"][number], "id" | "mode" | "mapId" | "mapChangesAt">;

/** Карта «Отары»: текущая карта арен и принудительный выбор карты для следующей арены (права проверяет сервер). */
export default function AdminFlockMap({ arenas, maps }: { arenas: Arena[]; maps?: AdminFlockMaps }) {
  const t = useTranslations("admin.flockMap");
  const tf = useTranslations("flock.mapNames");
  const queryClient = useQueryClient();
  const set = useMutation({
    mutationFn: (body: { mapId?: number | null; retire?: boolean; recreateEmpty?: boolean }) => setAdminFlockNextMap(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-hub", "games-flock"] }),
  });
  const name = (id: number | undefined) => tf(MAP_KEYS[id ?? 0] ?? MAP_KEYS[0]);
  const normal = arenas.filter((a) => a.mode !== "circle");
  const next = maps?.nextMap ?? null;
  const timeOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <div className={s.row} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
      <span className={s.statLabel}>{t("title")}</span>
      {normal.length === 0 ? <span className={cx(s.muted, s.small)}>{t("noArena")}</span> : null}
      {normal.map((a) => (
        <span key={a.id} className={cx(s.muted, s.small)}>
          #{a.id}: {t("current", { map: name(a.mapId) })} · {!a.mapChangesAt ? t("changed") : t("changes", { time: timeOf(a.mapChangesAt) })}
        </span>
      ))}
      <span className={cx(s.muted, s.small)}>{next === null ? t("nextNone") : t("nextSet", { map: name(next) })}</span>
      <div className={s.chips} role="group" aria-label={t("next")}>
        {PICKABLE_MAPS.filter(({ id }) => id !== NIGHT_ID || maps?.nightEnabled !== false).map(({ k, id }) => (
          <button key={k} type="button" className={s.chip} aria-pressed={next === id} disabled={set.isPending} onClick={() => set.mutate({ mapId: id })}>
            {name(id)}
          </button>
        ))}
        <button type="button" className={s.chip} disabled={set.isPending || next === null} onClick={() => set.mutate({ mapId: null })}>
          {t("clear")}
        </button>
      </div>
      <div className={s.row}>
        <button type="button" className={cx(s.btn, s.btnSm)} disabled={set.isPending || normal.length === 0} onClick={() => set.mutate({ retire: true })}>
          {t("switchNow")}
        </button>
        <button type="button" className={cx(s.btn, s.btnSm)} disabled={set.isPending || normal.length === 0} onClick={() => set.mutate({ recreateEmpty: true })}>
          {t("recreateEmpty")}
        </button>
      </div>
      <AdminFrostValley />
    </div>
  );
}
