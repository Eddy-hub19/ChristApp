"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/queryKeys";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import { deleteSavedVerse, getUserCollection, type UserCollection } from "@/lib/versesApi";
import styles from "./ProfileCollection.module.scss";

/** «Добавлено» в профиле: сохранённые стихи (заметка к стиху показывается под ним). editable - у себя (добавить/удалить), иначе только чтение у другого человека. */
export default function ProfileCollection({ userId, editable = false }: { userId: string; editable?: boolean }) {
  const t = useTranslations("profileCollection");
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = queryKeys.verses.collection(userId);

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

  return (
    <section className={styles.root} aria-label={t("title")}>
      <div className={styles.head}>
        <h2 className={styles.title}>
          {t("title")}
          <span className={styles.count}>{verses.length}</span>
        </h2>
        {editable ? (
          <button
            type="button"
            className={styles.addBtn}
            aria-label={t("addVerse")}
            title={t("addVerse")}
            onClick={() => router.push("/bible")}
          >
            +
          </button>
        ) : null}
      </div>

      {isLoading ? null : verses.length === 0 ? (
        <p className={styles.empty}>{editable ? t("emptyOwn") : t("emptyOther")}</p>
      ) : (
        <ul className={styles.list}>
          {verses.map((v) => (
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
              ))}
        </ul>
      )}
    </section>
  );
}
