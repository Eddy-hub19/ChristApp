"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/queryKeys";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import {
  addProfileNote,
  deleteProfileNote,
  deleteSavedVerse,
  getUserCollection,
  type UserCollection,
} from "@/lib/versesApi";
import styles from "./ProfileCollection.module.scss";

type Tab = "verses" | "notes";

/** «Добавлено» в профиле: сохранённые стихи и свои заметки. editable - у себя (добавить/удалить), иначе только чтение у другого человека. */
export default function ProfileCollection({ userId, editable = false }: { userId: string; editable?: boolean }) {
  const t = useTranslations("profileCollection");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("verses");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const key = queryKeys.verses.collection(userId);

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => getUserCollection(userId),
    staleTime: 30_000,
  });
  const verses = data?.verses ?? [];
  const notes = data?.notes ?? [];

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: queryKeys.verses.saved() });
  };

  const addNote = useMutation({
    mutationFn: (text: string) => addProfileNote(text),
    onSuccess: () => {
      setDraft("");
      setAdding(false);
      refresh();
    },
  });
  const removeNote = useMutation({
    mutationFn: (id: string) => deleteProfileNote(id),
    onMutate: (id) => {
      queryClient.setQueryData<UserCollection>(key, (prev) => (prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev));
    },
    onSettled: refresh,
  });
  const removeVerse = useMutation({
    mutationFn: (id: string) => deleteSavedVerse(id),
    onMutate: (id) => {
      queryClient.setQueryData<UserCollection>(key, (prev) => (prev ? { ...prev, verses: prev.verses.filter((v) => v.id !== id) } : prev));
    },
    onSettled: refresh,
  });

  const items = tab === "verses" ? verses : notes;

  return (
    <section className={styles.root} aria-label={t("title")}>
      <div className={styles.head}>
        <h2 className={styles.title}>{t("title")}</h2>
        <div className={styles.tabs} role="tablist">
          {(["verses", "notes"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={`${styles.tab} ${tab === k ? styles.tabActive : ""}`}
              onClick={() => setTab(k)}
            >
              {t(k)}
              <span className={styles.count}>{k === "verses" ? verses.length : notes.length}</span>
            </button>
          ))}
        </div>
        {editable ? (
          <button
            type="button"
            className={styles.addBtn}
            aria-label={tab === "verses" ? t("addVerse") : t("addNote")}
            title={tab === "verses" ? t("addVerse") : t("addNote")}
            onClick={() => (tab === "verses" ? router.push("/bible") : setAdding((v) => !v))}
          >
            +
          </button>
        ) : null}
      </div>

      {editable && tab === "notes" && adding ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) addNote.mutate(draft.trim());
          }}
        >
          <textarea
            className={styles.textarea}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            rows={4}
            placeholder={t("notePlaceholder")}
            autoFocus
          />
          <div className={styles.formActions}>
            <button type="button" className={styles.ghost} onClick={() => setAdding(false)}>
              {t("cancel")}
            </button>
            <button type="submit" className={styles.primary} disabled={!draft.trim() || addNote.isPending}>
              {t("add")}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? null : items.length === 0 ? (
        <p className={styles.empty}>{editable ? t("emptyOwn") : t("emptyOther")}</p>
      ) : (
        <ul className={styles.list}>
          {tab === "verses"
            ? verses.map((v) => (
                <li key={v.id} className={styles.item}>
                  <div className={styles.itemBody}>
                    <span className={styles.ref}>
                      {v.book} {v.chapter}:{v.verse}
                      <span className={styles.badge}>{v.translation}</span>
                    </span>
                    <p className={styles.text}>{scripturePlainText(v.text)}</p>
                    {v.note ? <p className={styles.note}>{v.note}</p> : null}
                  </div>
                  {editable ? (
                    <button type="button" className={styles.remove} aria-label={t("remove")} title={t("remove")} onClick={() => removeVerse.mutate(v.id)}>
                      ×
                    </button>
                  ) : null}
                </li>
              ))
            : notes.map((n) => (
                <li key={n.id} className={styles.item}>
                  <div className={styles.itemBody}>
                    <p className={styles.text}>{n.text}</p>
                    <span className={styles.date}>{new Date(n.createdAt).toLocaleDateString()}</span>
                  </div>
                  {editable ? (
                    <button type="button" className={styles.remove} aria-label={t("remove")} title={t("remove")} onClick={() => removeNote.mutate(n.id)}>
                      ×
                    </button>
                  ) : null}
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}
