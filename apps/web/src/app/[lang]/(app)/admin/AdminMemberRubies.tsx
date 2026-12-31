"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ARTIFACT_IDS } from "@/components/FlockMiniGame/flockArtifacts";
import { LEGENDARY_SKIN_IDS, WINTER_SKIN_IDS } from "@/lib/rubies";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { EmeraldIcon } from "@/components/icons/game";
import {
  AdminHttpError,
  adjustAdminMemberColiseum,
  adjustAdminMemberEmeralds,
  adjustAdminMemberRubies,
  adminMemberFlockQueryKey,
  fetchAdminMemberFlock,
  grantAdminMemberArtifact,
  grantAdminMemberSkin,
} from "@/lib/queries/adminQueries";
import { describeRubyTx, type RubyTxI18n } from "@/lib/rubyTransactions";
import styles from "./admin.module.scss";

/** Блок «Рубіни» у картці учасника: баланс, куплені скіни, журнал і ручне нарахування/списання. */
export default function AdminMemberRubies({ memberId, readOnly = false }: { memberId: string; readOnly?: boolean }) {
  const t = useTranslations("admin.rubies");
  const tf = useTranslations("flock");
  const i18n = {
    t: t as unknown as RubyTxI18n["t"],
    skinName: (id: number) => tf(`skins.${id}`),
    artifactName: (id: number) => tf(`artifacts.items.${id}.name`),
    questName: (id: string) => (tf.has(`quests.items.${id}.short`) ? tf(`quests.items.${id}.short`) : id),
  };
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("1");
  const [reason, setReason] = useState("");
  const [eAmount, setEAmount] = useState("");
  const [eReason, setEReason] = useState("");
  const [cAmount, setCAmount] = useState("");
  const [cReason, setCReason] = useState("");
  const [grantId, setGrantId] = useState<number>(ARTIFACT_IDS[0]);
  const [skinGrantId, setSkinGrantId] = useState<number>(LEGENDARY_SKIN_IDS[0]);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: adminMemberFlockQueryKey(memberId),
    queryFn: () => fetchAdminMemberFlock(memberId),
    enabled: open,
  });

  const adjust = useMutation({
    mutationFn: ({ delta, why }: { delta: number; why: string }) => adjustAdminMemberRubies(memberId, delta, why),
    onSuccess: async () => {
      setReason("");
      setError(null);
      await queryClient.invalidateQueries({ queryKey: adminMemberFlockQueryKey(memberId) });
    },
    onError: (e) => {
      const code = e instanceof AdminHttpError ? e.message : "";
      setError(["reason_required", "invalid_amount", "insufficient_balance", "user_not_found"].includes(code) ? code : "generic");
    },
  });

  const adjustE = useMutation({
    mutationFn: ({ delta, why }: { delta: number; why: string }) => adjustAdminMemberEmeralds(memberId, delta, why),
    onSuccess: async () => {
      setEAmount("");
      setEReason("");
      setError(null);
      await queryClient.invalidateQueries({ queryKey: adminMemberFlockQueryKey(memberId) });
    },
    onError: (e) => {
      const code = e instanceof AdminHttpError ? e.message : "";
      setError(["reason_required", "invalid_amount", "insufficient_balance", "emerald_cap", "user_not_found"].includes(code) ? code : "generic");
    },
  });

  const adjustC = useMutation({
    mutationFn: ({ delta, why }: { delta: number; why: string }) => adjustAdminMemberColiseum(memberId, delta, why),
    onSuccess: async () => {
      setCAmount("");
      setCReason("");
      setError(null);
      await queryClient.invalidateQueries({ queryKey: adminMemberFlockQueryKey(memberId) });
    },
    onError: (e) => {
      const code = e instanceof AdminHttpError ? e.message : "";
      setError(["reason_required", "invalid_amount", "user_not_found"].includes(code) ? code : "generic");
    },
  });

  const submitC = (e: React.FormEvent) => {
    e.preventDefault();
    const delta = Number(cAmount);
    if (!cReason.trim()) return setError("reason_required");
    if (!Number.isInteger(delta) || delta === 0) return setError("invalid_amount");
    setError(null);
    adjustC.mutate({ delta, why: cReason.trim() });
  };

  const submitE = (e: React.FormEvent) => {
    e.preventDefault();
    const delta = Number(eAmount);
    if (!eReason.trim()) return setError("reason_required");
    if (!Number.isInteger(delta) || delta === 0) return setError("invalid_amount");
    setError(null);
    adjustE.mutate({ delta, why: eReason.trim() });
  };

  const grant = useMutation({
    mutationFn: (artifact: number) => grantAdminMemberArtifact(memberId, artifact),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: adminMemberFlockQueryKey(memberId) });
    },
    onError: (e) => {
      const code = e instanceof AdminHttpError ? e.message : "";
      setError(["already_owned", "invalid_artifact", "user_not_found"].includes(code) ? code : "generic");
    },
  });

  const grantSkin = useMutation({
    mutationFn: (skin: number) => grantAdminMemberSkin(memberId, skin),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: adminMemberFlockQueryKey(memberId) });
    },
    onError: (e) => {
      const code = e instanceof AdminHttpError ? e.message : "";
      setError(["already_owned", "invalid_skin", "user_not_found"].includes(code) ? code : "generic");
    },
  });

  /* «−» забирает рубины, «+» начисляет: количество из поля, причина по желанию. */
  const changeRubies = (sign: 1 | -1) => {
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0) return setError("invalid_amount");
    setError(null);
    adjust.mutate({ delta: sign * n, why: reason.trim() || t("quickReason") });
  };

  const data = query.data;
  return (
    <section className={styles.section}>
      <button type="button" className={styles.rubiesToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <RubyIcon size={16} /> {t("title")}
        {data ? <strong>{data.rubies}</strong> : null}
      </button>
      {open ? (
        <div className={styles.rubiesBody}>
          {query.isLoading ? <p className={styles.meta}>{t("loading")}</p> : null}
          {query.isError ? <p className={styles.error}>{t("errors.generic")}</p> : null}
          {data ? (
            <>
              <p className={styles.meta}>
                <strong>{t("balance")}</strong>{" "}
                <span className={styles.rubiesBalance}>
                  <RubyIcon size={14} /> {tf("rubies.count", { count: data.rubies })}
                </span>
                <br />
                <strong>{t("emeraldBalance")}</strong>{" "}
                <span className={styles.rubiesBalance}>
                  <EmeraldIcon size={14} /> {tf("emeralds.count", { count: data.emeralds ?? 0 })}
                </span>
                <br />
                <strong>{t("coliseumWins")}</strong> {data.coliseum ? `${data.coliseum.wins} (${data.coliseum.toSkin}/${data.coliseum.perSkin})` : 0}
                <br />
                <strong>{t("skins")}</strong>{" "}
                {data.ownedSkins.length ? data.ownedSkins.map((id) => tf(`skins.${id}`)).join(", ") : t("noSkins")}
                <br />
                <strong>{t("artifacts")}</strong>{" "}
                {data.ownedArtifacts?.length
                  ? data.ownedArtifacts.map((id) => `${tf(`artifacts.items.${id}.name`)}${id === data.selectedArtifact ? ` (${t("artifactWorn")})` : ""}`).join(", ")
                  : t("noArtifacts")}
              </p>
              {readOnly ? null : (
              <>
              <form
                className={styles.rubiesForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  grant.mutate(grantId);
                }}
              >
                <select className={styles.field} value={grantId} onChange={(e) => setGrantId(Number(e.target.value))} aria-label={t("pickArtifact")}>
                  {ARTIFACT_IDS.map((id) => (
                    <option key={id} value={id}>
                      {tf(`artifacts.items.${id}.name`)}
                    </option>
                  ))}
                </select>
                <button type="submit" className={styles.btn} disabled={grant.isPending}>
                  {t("grantBtn")}
                </button>
              </form>
              <form
                className={styles.rubiesForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  grantSkin.mutate(skinGrantId);
                }}
              >
                <select className={styles.field} value={skinGrantId} onChange={(e) => setSkinGrantId(Number(e.target.value))} aria-label={t("pickSkin")}>
                  {[...WINTER_SKIN_IDS, ...LEGENDARY_SKIN_IDS].map((id) => (
                    <option key={id} value={id}>
                      {tf(`skins.${id}`)}
                    </option>
                  ))}
                </select>
                <button type="submit" className={styles.btn} disabled={grantSkin.isPending}>
                  {t("grantSkinBtn")}
                </button>
              </form>
              <form className={styles.rubiesForm} onSubmit={(e) => e.preventDefault()}>
                <button type="button" className={`${styles.btn} ${styles.stepBtn}`} disabled={adjust.isPending || data.rubies <= 0} onClick={() => changeRubies(-1)} aria-label={t("take")} title={t("take")}>
                  −
                </button>
                <input
                  type="number"
                  className={`${styles.field} ${styles.fieldNarrow}`}
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-label={t("amountLabel")}
                />
                <button type="button" className={`${styles.btn} ${styles.stepBtn}`} disabled={adjust.isPending} onClick={() => changeRubies(1)} aria-label={t("give")} title={t("give")}>
                  +
                </button>
                <input
                  type="text"
                  className={`${styles.field} ${styles.fieldGrow}`}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("reasonOptional")}
                  aria-label={t("reasonLabel")}
                />
              </form>
              <form className={styles.rubiesForm} onSubmit={submitE}>
                <input
                  type="number"
                  className={`${styles.field} ${styles.fieldNarrow}`}
                  step={1}
                  inputMode="numeric"
                  value={eAmount}
                  onChange={(e) => setEAmount(e.target.value)}
                  placeholder={t("emeraldAmountPlaceholder")}
                  aria-label={t("emeraldAmountLabel")}
                />
                <input
                  type="text"
                  className={`${styles.field} ${styles.fieldGrow}`}
                  maxLength={300}
                  value={eReason}
                  onChange={(e) => setEReason(e.target.value)}
                  placeholder={t("reasonPlaceholder")}
                  aria-label={t("reasonLabel")}
                  required
                />
                <button type="submit" className={styles.btn} disabled={adjustE.isPending}>
                  {adjustE.isPending ? t("applying") : t("emeraldApply")}
                </button>
              </form>
              <form className={styles.rubiesForm} onSubmit={submitC}>
                <input
                  type="number"
                  className={`${styles.field} ${styles.fieldNarrow}`}
                  step={1}
                  inputMode="numeric"
                  value={cAmount}
                  onChange={(e) => setCAmount(e.target.value)}
                  placeholder={t("coliseumAmountPlaceholder")}
                  aria-label={t("coliseumAmountLabel")}
                />
                <input
                  type="text"
                  className={`${styles.field} ${styles.fieldGrow}`}
                  maxLength={300}
                  value={cReason}
                  onChange={(e) => setCReason(e.target.value)}
                  placeholder={t("reasonPlaceholder")}
                  aria-label={t("reasonLabel")}
                  required
                />
                <button type="submit" className={styles.btn} disabled={adjustC.isPending}>
                  {adjustC.isPending ? t("applying") : t("coliseumApply")}
                </button>
              </form>
              </>
              )}
              {error ? <p className={styles.error}>{t(`errors.${error}`)}</p> : null}
              <h4 className={styles.rubiesH}>{t("history")}</h4>
              {data.transactions.length === 0 ? (
                <p className={styles.meta}>{t("noHistory")}</p>
              ) : (
                <ul className={styles.rubiesLog}>
                  {data.transactions.map((tx) => {
                    const v = describeRubyTx(tx, i18n);
                    return (
                      <li key={tx.id} title={v.hint ?? undefined}>
                        <span className={tx.delta > 0 ? styles.plus : tx.delta < 0 ? styles.minus : styles.zero}>
                          {tx.delta > 0 ? "+" : ""}
                          {tx.delta}
                        </span>
                        <span className={styles.rubiesTx}>
                          <span>{v.title}</span>
                          {v.note || tx.actorId ? (
                            <small className={styles.rubiesNote}>
                              {v.note}
                              {tx.actorId ? `${v.note ? " · " : ""}${t("by", { id: tx.actorId.slice(0, 8) })}` : ""}
                            </small>
                          ) : null}
                        </span>
                        <time dateTime={tx.createdAt}>
                          <span>{v.date}</span>
                          <small>{t("balanceAfter", { balance: tx.balanceAfter })}</small>
                        </time>
                      </li>
                    );
                  })}
                </ul>
              )}
              <h4 className={styles.rubiesH}>{t("emeraldHistory")}</h4>
              {(data.emeraldTransactions ?? []).length === 0 ? (
                <p className={styles.meta}>{t("noHistory")}</p>
              ) : (
                <ul className={styles.rubiesLog}>
                  {(data.emeraldTransactions ?? []).map((tx) => {
                    const v = describeRubyTx(tx, i18n);
                    return (
                      <li key={tx.id} title={v.hint ?? undefined}>
                        <span className={tx.delta > 0 ? styles.plus : tx.delta < 0 ? styles.minus : styles.zero}>
                          {tx.delta > 0 ? "+" : ""}
                          {tx.delta}
                        </span>
                        <span className={styles.rubiesTx}>
                          <span>{v.title}</span>
                          {v.note || tx.actorId ? (
                            <small className={styles.rubiesNote}>
                              {v.note}
                              {tx.actorId ? `${v.note ? " · " : ""}${t("by", { id: tx.actorId.slice(0, 8) })}` : ""}
                            </small>
                          ) : null}
                        </span>
                        <time dateTime={tx.createdAt}>
                          <span>{v.date}</span>
                          <small>{t("balanceAfter", { balance: tx.balanceAfter })}</small>
                        </time>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
