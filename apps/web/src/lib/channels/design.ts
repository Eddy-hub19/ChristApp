import type { CSSProperties } from "react";
import { mediaUrl, type ChannelDesign } from "./api";

export const DEFAULT_ACCENT = "#8b6cf0";
export const DEFAULT_DESIGN: ChannelDesign = { background: "default", colors: [], angle: 160, dim: 40, cardOpacity: 86, accent2: null, imageAssetId: null, imageUrl: null, effects: [] };

/** Фон страницы канала; undefined - стандартный фон приложения. */
export function backdropOf(design: ChannelDesign): CSSProperties | undefined {
  if (design.background === "color" && design.colors[0]) return { background: design.colors[0] };
  if (design.background === "gradient" && design.colors.length > 1) return { background: `linear-gradient(${design.angle}deg, ${design.colors.join(", ")})` };
  if (design.background === "image" && design.imageUrl) {
    const shade = `rgba(0, 0, 0, ${design.dim / 100})`;
    const url = design.imageUrl.startsWith("blob:") ? design.imageUrl : mediaUrl(design.imageUrl);
    return { background: `linear-gradient(${shade}, ${shade}), url("${url}") center / cover no-repeat` };
  }
  return undefined;
}

/** Переменные канала: действуют только внутри его страницы и не трогают тему приложения. */
export function channelVars(accent: string, design: ChannelDesign): CSSProperties {
  const custom = backdropOf(design) !== undefined || design.cardOpacity !== DEFAULT_DESIGN.cardOpacity;
  return {
    "--channel": accent,
    "--channel-fill": design.accent2 ? `linear-gradient(135deg, ${accent}, ${design.accent2})` : accent,
    ...(custom ? { "--card": `color-mix(in srgb, var(--surface) ${design.cardOpacity}%, transparent)` } : {}),
  } as CSSProperties;
}
