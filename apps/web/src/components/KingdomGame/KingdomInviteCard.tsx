"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { fetchKingdomInvite } from "./kingdomApi";
import styles from "./KingdomInviteCard.module.scss";

type Props = { code: string; senderName: string; isOwn: boolean };

/** Пока приглашение не принято, статус перепроверяется, чтобы отправитель увидел вошедшего без перезагрузки. */
const PENDING_REFETCH_MS = 30_000;

/** Карточка-приглашение в королевство: иллюстрация, название, статус и кнопка входа. */
export default function KingdomInviteCard({ code, senderName, isOwn }: Props) {
  const t = useTranslations("chatShared.kingdomInvite");
  const { data } = useQuery({
    queryKey: ["kingdom", "invite", code],
    queryFn: () => fetchKingdomInvite(code),
    staleTime: PENDING_REFETCH_MS,
    refetchOnWindowFocus: true,
    refetchInterval: (q) => (q.state.data && !q.state.data.accepted && !q.state.data.solo ? PENDING_REFETCH_MS : false),
    retry: 1,
  });

  const member = Boolean(data?.role);
  // пока статус не загружен (или сервер недоступен) кнопка остаётся: вход всё равно проверит сервер
  const blocked = data === null ? t("gone") : data && !member ? (data.solo ? t("closed") : data.accepted ? t("full") : null) : null;
  const accepted = member && data?.accepted === true;
  const status = blocked ?? (accepted ? t("accepted") : isOwn ? t("sent") : t("from", { name: senderName }));
  const action = accepted ? t("go") : member || isOwn ? t("open") : t("join");

  return (
    <div className={styles.card}>
      <div className={styles.scene} aria-hidden>
        <Image src="/promo/banner-day.webp" alt="" width={1200} height={309} unoptimized />
        <span className={styles.lights} />
        <span className={styles.snow} />
      </div>
      <div className={styles.body}>
        <span className={styles.title}>{t("title")}</span>
        {data !== null && <span className={styles.name}>{data?.name || t("defaultName", { code })}</span>}
        <span className={styles.sub}>{t("sub")}</span>
        <span className={accepted ? `${styles.status} ${styles.statusAccepted}` : styles.status}>{status}</span>
        {!blocked && (
          <Link
            href={`/games/kingdom?room=${code}`}
            prefetch={false}
            className={isOwn && !accepted ? `${styles.button} ${styles.buttonQuiet}` : styles.button}
            data-bubble-control
          >
            {action}
          </Link>
        )}
      </div>
    </div>
  );
}
