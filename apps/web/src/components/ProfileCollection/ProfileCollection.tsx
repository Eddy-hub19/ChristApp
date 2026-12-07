"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { queryKeys } from "@/lib/queryKeys";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import { deleteSavedVerse, getUserCollection, type UserCollection } from "@/lib/versesApi";
import styles from "./ProfileCollection.module.scss";

/** «Стихи» в профиле (выпадающий блок): сохранённые стихи (заметка к стиху показывается под ним). editable - у себя (добавить/удалить), иначе только чтение у другого человека. */
export default function ProfileCollection({ userId, editable = false }: { userId: string; editable?: boolean }) {
  const t = useTranslations("profileCollection");
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = queryKeys.verses.collection(userId);
  /** Блок «Стихи» - выпадающий: по умолчанию закрыт, открывается по нажатию на заголовок. */
  const [open, setOpen] = useState(false);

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
    <section className={styles.root} aria-label={t("verses")}>
      <div className={styles.head}>
        <h2 className={styles.titleWrap}>
          <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span className={styles.title}>
              {t("verses")}
              <span className={styles.count}>{verses.length}</span>
            </span>
            <ChevronDown size={18} aria-hidden className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} />
          </button>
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

      {!open || isLoading ? null : verses.length === 0 ? (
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
