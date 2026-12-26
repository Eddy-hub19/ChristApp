import { useCallback } from "react";
import { SITES, TOOL_KEYS, type GoalDef } from "./kingdomMap";

type T = (key: string, values?: Record<string, string | number>) => string;

/** Локализованная подпись задания главы: одна на игру и на карту кампании. `t` - useTranslations("kingdom"). */
export function useGoalLabel(t: T) {
  return useCallback(
    (g: GoalDef) => {
      if (g.kind === "build") return t("goal.build", { name: t(`buildings.${SITES[g.site].type}`) });
      if (g.kind === "gather") return t(`goal.gather${g.res}`);
      if (g.kind === "level") return t("goal.level", { name: t(`buildings.${SITES[g.site].type}`), n: g.level });
      if (g.kind === "tool") return t("goal.tool", { name: t(`tool.${TOOL_KEYS[g.tool]}`), n: g.level });
      if (g.kind === "stat") return t(`goal.stat_${g.key}`);
      if (g.kind === "ms") return t(`goal.ms${g.id}`);
      if (g.kind === "zp") return t(`goal.zp${g.zone}_${g.points[0]}`);
      if (g.kind === "templeStage") return t(`goal.templeStage${g.section}`);
      if (g.kind === "beast") return t(`goal.beast${g.id}`);
      if (g.kind === "fort") return t(`goal.fort${g.bit}`);
      if (g.kind === "have") return t(`goal.have_${g.res}`);
      if (g.kind === "deliver") return t(`goal.deliver${g.res}`);
      if (g.kind === "depot") return t(`goal.depot${g.code}`);
      if (g.kind === "ship") return t(`goal.ship${g.stage}`);
      if (g.kind === "explore" && g.zone === 3) return t("goal.explore3");
      if (g.kind === "hold") return t(`goal.hold${g.code}`);
      if (g.kind === "boss" || g.kind === "kills") return t(g.kind === "boss" ? "goal.boss" : "goal.kills");
      return t(`goal.${g.kind}`);
    },
    [t],
  );
}
