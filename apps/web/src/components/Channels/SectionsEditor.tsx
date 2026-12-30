import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { channelKeys, channelsFetch, type Channel } from "@/lib/channels/api";
import { useChannelError } from "@/lib/channels/hooks";
import s from "./Channels.module.scss";

const MAX_SECTIONS = 12;
const SUGGESTED = ["music", "sermons", "podcasts", "thoughts", "verses", "updates"] as const;

type Row = { key: string; id?: string; title: string; visible: boolean };

/** Вкладки канала: названия, порядок и видимость. */
export default function SectionsEditor({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const t = useTranslations("channels");
  const errorText = useChannelError();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Row[]>(() => channel.sections.map((x) => ({ ...x, key: x.id })));
  const add = (title: string) => setRows((prev) => (prev.length >= MAX_SECTIONS ? prev : [...prev, { key: crypto.randomUUID(), title, visible: true }]));
  const patch = (key: string, data: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...data } : r)));
  const move = (index: number, step: 1 | -1) =>
    setRows((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });
  const save = useMutation({
    mutationFn: () => channelsFetch(`/${channel.id}/sections`, "PUT", { sections: rows.map(({ id, title, visible }) => ({ id, title, visible })) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: channelKeys.all });
      onClose();
    },
  });
  const used = new Set(rows.map((r) => r.title.toLowerCase()));

  return (
    <Sheet
      open
      fullscreenOnMobile
      title={t("sections")}
      onClose={onClose}
      footer={
        <button type="button" className={s.primary} disabled={save.isPending || rows.some((r) => !r.title.trim())} onClick={() => save.mutate()}>
          {t("save")}
        </button>
      }
    >
      <div className={s.form}>
        <p className={s.hint}>{t("sectionsHint")}</p>
        {rows.map((row, index) => (
          <div key={row.key} className={s.cardEditTools}>
            <input className={s.input} value={row.title} maxLength={40} placeholder={t("sectionName")} onChange={(e) => patch(row.key, { title: e.target.value })} />
            <button type="button" className={s.iconButton} onClick={() => patch(row.key, { visible: !row.visible })} aria-pressed={!row.visible} aria-label={t("toggleVisibility")}>
              {row.visible ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
            </button>
            <button type="button" className={s.iconButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("moveUp")}>
              <ArrowUp size={16} aria-hidden />
            </button>
            <button type="button" className={s.iconButton} disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label={t("moveDown")}>
              <ArrowDown size={16} aria-hidden />
            </button>
            <button type="button" className={s.iconButton} onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))} aria-label={t("remove")}>
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
        ))}
        <div className={s.swatches}>
          {SUGGESTED.map((key) => {
            const title = t(`suggested.${key}`);
            return used.has(title.toLowerCase()) ? null : (
              <button key={key} type="button" className={s.chip} onClick={() => add(title)}>
                + {title}
              </button>
            );
          })}
        </div>
        <button type="button" className={s.secondary} disabled={rows.length >= MAX_SECTIONS} onClick={() => add("")}>
          <Plus size={16} aria-hidden /> {t("addSection")}
        </button>
        {save.isError ? <p className={s.error} role="alert">{errorText(save.error)}</p> : null}
      </div>
    </Sheet>
  );
}
