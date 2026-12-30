"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bug, ChevronDown, Heart, ImagePlus, Lightbulb, MessageCircle, Plus, ThumbsDown, Trash2, X, type LucideIcon } from "lucide-react";
import { APP_WHATS_NEW, latestAppVersion } from "@/components/AppWhatsNew/appWhatsNewData";
import { CATEGORIES, FACES, feedbackFetch, FeedbackError, fileUrl, LIMITS, SECTIONS, uploadScreenshot, type Category, type Section } from "@/lib/feedback";
import { useDraft } from "./useDraft";
import s from "./Feedback.module.scss";

export const CATEGORY_STYLE: Record<Category, { icon: LucideIcon; color: string }> = {
  like: { icon: Heart, color: "#e2798a" },
  dislike: { icon: ThumbsDown, color: "#c78f6b" },
  idea: { icon: Lightbulb, color: "#d4af5a" },
  bug: { icon: Bug, color: "#6fa8c9" },
  other: { icon: MessageCircle, color: "#9d8fd1" },
};

export function useFeedbackError() {
  const t = useTranslations("feedback.errors");
  return (error: unknown) => {
    const code = error instanceof FeedbackError ? error.code : "failed";
    return t.has(code) ? t(code) : t("failed");
  };
}

/** Поле растёт вместе с текстом. */
function AutoArea({ value, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} {...props} />;
}

export default function FeedbackForm({ account, version, onSent }: { account: string; version: number | null; onSent: () => void }) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const errorText = useFeedbackError();
  const queryClient = useQueryClient();
  const { draft, setDraft, reset } = useDraft(account);
  const [open, setOpen] = useState<Category[]>(() => CATEGORIES.filter((c) => draft.items[c].some(Boolean) || draft.files.some((f) => f.category === c)));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const setItems = (category: Category, items: string[]) => setDraft((d) => ({ ...d, items: { ...d.items, [category]: items } }));
  const toggle = (category: Category) => setOpen((list) => (list.includes(category) ? list.filter((c) => c !== category) : [...list, category]));

  const attach = async (category: Category, files: FileList | null) => {
    if (!files?.length) return;
    setUploadError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, LIMITS.attachments - draft.files.length)) {
        const uploaded = await uploadScreenshot(file);
        setDraft((d) => ({ ...d, files: [...d.files, { ...uploaded, category }] }));
      }
    } catch (e) {
      setUploadError(errorText(e));
    } finally {
      setUploading(false);
    }
  };

  const items = CATEGORIES.flatMap((category) => draft.items[category].filter((x) => x.trim()).map((text) => ({ category, text })));
  const ready = draft.rating !== null || items.length > 0 || draft.files.length > 0;

  const send = useMutation({
    mutationFn: () =>
      feedbackFetch("", {
        clientId: draft.clientId,
        rating: draft.rating,
        section: draft.section,
        items,
        attachments: draft.files.map(({ id, category }) => ({ id, category })),
        updateVersion: version,
        appVersion: String(latestAppVersion(APP_WHATS_NEW)),
        locale,
      }),
    onSuccess: () => {
      reset();
      void queryClient.invalidateQueries({ queryKey: ["feedback"] });
      onSent();
    },
  });

  return (
    <form
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !send.isPending && !uploading) send.mutate();
      }}
    >
      {version ? <p className={s.version}>{t("aboutUpdate", { version })}</p> : null}

      <div className={s.faces} role="radiogroup" aria-label={t("rating")}>
        {FACES.map((face, i) => (
          <button key={face} type="button" role="radio" aria-checked={draft.rating === i + 1} aria-label={t(`faces.${i + 1}`)} onClick={() => setDraft((d) => ({ ...d, rating: d.rating === i + 1 ? null : i + 1 }))}>
            {face}
          </button>
        ))}
      </div>

      {CATEGORIES.map((category) => {
        const { icon: Icon, color } = CATEGORY_STYLE[category];
        const expanded = open.includes(category);
        const list = draft.items[category];
        const files = draft.files.filter((f) => f.category === category);
        const filled = list.filter((x) => x.trim()).length + files.length;
        return (
          <section key={category} className={s.category} style={{ "--tone": color } as React.CSSProperties} data-open={expanded || undefined}>
            <button type="button" className={s.categoryHead} onClick={() => toggle(category)} aria-expanded={expanded}>
              <span className={s.categoryIcon}>
                <Icon size={16} aria-hidden />
              </span>
              <span>{t(`categories.${category}`)}</span>
              {filled ? <b>{filled}</b> : null}
              <ChevronDown size={16} aria-hidden className={s.chevron} />
            </button>
            {expanded ? (
              <div className={s.categoryBody}>
                <ol className={s.items}>
                  {list.map((text, i) => (
                    <li key={i}>
                      <span aria-hidden>{i + 1}.</span>
                      <AutoArea
                        value={text}
                        maxLength={LIMITS.textLength}
                        placeholder={t("placeholder")}
                        aria-label={`${t(`categories.${category}`)} ${i + 1}`}
                        autoFocus={i === list.length - 1 && !text}
                        onChange={(e) => setItems(category, list.map((x, j) => (j === i ? e.target.value : x)))}
                      />
                      {list.length > 1 ? (
                        <button type="button" className={s.iconButton} onClick={() => setItems(category, list.filter((_, j) => j !== i))} aria-label={t("removeItem")}>
                          <Trash2 size={14} aria-hidden />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ol>
                {files.length ? (
                  <div className={s.shots}>
                    {files.map((f) => (
                      <span key={f.id} className={s.shot}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={fileUrl(f.url)} alt={t("screenshot")} />
                        <button type="button" onClick={() => setDraft((d) => ({ ...d, files: d.files.filter((x) => x.id !== f.id) }))} aria-label={t("removeScreenshot")}>
                          <X size={12} aria-hidden />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className={s.row}>
                  {list.length < LIMITS.itemsPerCategory ? (
                    <button type="button" className={s.ghost} onClick={() => setItems(category, [...list, ""])}>
                      <Plus size={14} aria-hidden /> {t("addItem")}
                    </button>
                  ) : null}
                  {draft.files.length < LIMITS.attachments ? (
                    <label className={s.ghost}>
                      <ImagePlus size={14} aria-hidden /> {uploading ? t("uploading") : t("attach")}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        disabled={uploading}
                        onChange={(e) => {
                          void attach(category, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        );
      })}

      <label className={s.sectionPick}>
        <span>{t("sectionLabel")}</span>
        <select value={draft.section} onChange={(e) => setDraft((d) => ({ ...d, section: e.target.value as Section | "" }))}>
          <option value="">{t("sectionAny")}</option>
          {SECTIONS.map((x) => (
            <option key={x} value={x}>
              {t(`sections.${x}`)}
            </option>
          ))}
        </select>
      </label>

      <p className={s.privacy}>{t("privacy")}</p>
      {uploadError ? <p className={s.error} role="alert">{uploadError}</p> : null}
      {send.isError ? <p className={s.error} role="alert">{errorText(send.error)}</p> : null}

      <button type="submit" className={s.send} disabled={!ready || send.isPending || uploading}>
        {send.isPending ? <span className={s.spinner} aria-hidden /> : null}
        {t("send")}
      </button>
    </form>
  );
}
