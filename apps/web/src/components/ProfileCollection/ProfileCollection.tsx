"use client";

import { useState } from "react";
import { BookMarked, ChevronDown, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/queryKeys";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import { deleteSavedVerse, getUserCollection, type UserCollection } from "@/lib/versesApi";
import styles from "./ProfileCollection.module.scss";

const PREVIEW_COUNT = 3;

/** «Стихи» в профиле (карточки, первые три + «Показать все»): сохранённые стихи (заметка к стиху показывается под ним). editable - у себя (добавить/удалить), иначе только чтение у другого человека. */
export default function ProfileCollection({ userId, editable = false }: { userId: string; editable?: boolean }) {
  const t = useTranslations("profileCollection");
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = queryKeys.verses.collection(userId);
  /** Сначала показываем несколько стихов, остальные - по кнопке «Показать все». */
  const [expanded, setExpanded] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => getUserCollection(userId),
    staleTime: 30_000,
  });
  const verses = data?.verses ?? [];

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: queryKeys.verses.saved() });
  };

  const removeVerse = useMutation({
    mutationFn: (id: string) => deleteSavedVerse(id),
    onMutate: (id) => {
      queryClient.setQueryData<UserCollection>(key, (prev) => (prev ? { ...prev, verses: prev.verses.filter((v) => v.id !== id) } : prev));
    },
    onSettled: refresh,
  });

  const shown = expanded ? verses : verses.slice(0, PREVIEW_COUNT);

  return (
    <section className={styles.root} aria-label={t("verses")}>
      <div className={styles.head}>
        <h2 className={styles.title}>
          <BookMarked size={18} aria-hidden className={styles.titleIcon} />
          {t("verses")}
          <span className={styles.count}>{verses.length}</span>
        </h2>
        {editable ? (
          <button type="button" className={styles.addBtn} aria-label={t("addVerse")} title={t("addVerse")} onClick={() => router.push("/bible")}>
            <Plus size={16} aria-hidden />
            {t("addVerse")}
          </button>
        ) : null}
      </div>

      {isLoading ? null : verses.length === 0 ? (
        <p className={styles.empty}>{editable ? t("emptyOwn") : t("emptyOther")}</p>
      ) : (
        <>
          <ul className={styles.list}>
            {shown.map((v) => (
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
                    <X size={16} aria-hidden />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {verses.length > PREVIEW_COUNT ? (
            <button type="button" className={styles.more} aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
              {expanded ? t("showLess") : t("showAll", { count: verses.length })}
              <ChevronDown size={16} aria-hidden className={expanded ? styles.moreOpen : undefined} />
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
