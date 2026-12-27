"use client";

import { useTranslations } from "next-intl";
import KingdomCrewTalk from "./KingdomCrewTalk";
import { STORM_KINDS, STORM_REEF_MS, stormWhere } from "./kingdomStorm";
import type { IsleHud } from "./kingdomWorld";
import styles from "./KingdomIsleHud.module.scss";

/** Глава 11: шторм на палубе, карточка «что делать» на острове, подпись к найденному и реплики команды. */
export default function KingdomIsleHud({ info, story, parrot, onParrot, onTask }: { info: IsleHud | null; story: number | null; parrot: boolean; onParrot: (text: string) => void; onTask: (id: number) => void }) {
  const t = useTranslations("kingdom");
  const storm = info?.storm ?? null;
  return (
    <>
      {storm ? (
        <>
          <div className={storm.crash >= 0 ? styles.crash : styles.rain} aria-hidden />
          <div className={styles.panel} role="status">
            <p className={styles.title}>{t(storm.crash >= 0 ? "storm.crash" : storm.left <= STORM_REEF_MS ? "storm.reef" : "storm.title")}</p>
            {storm.crash < 0 ? (
              <>
                <div className={styles.water}>
                  <span style={{ width: `${storm.flood}%` }} />
                  <b>{t("storm.water", { n: storm.flood })}</b>
                </div>
                {storm.tasks.length ? (
                  <div className={styles.tasks}>
                    {storm.tasks.map((task) => (
                      <button key={task.id} type="button" disabled={!task.near} onPointerDown={(e) => { e.stopPropagation(); onTask(task.id); }}>
                        <b>{t(`storm.task.${STORM_KINDS[task.kind]}`)}</b>
                        <small>{task.pct ? `${task.pct}%` : task.near ? t("storm.press") : t(`storm.where.${stormWhere(task.spot)}`)}</small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className={styles.hint}>{t("storm.hold")}</p>
                )}
              </>
            ) : null}
          </div>
        </>
      ) : null}
      {/* на телефоне карточка, реплика и подсказка идут одной колонкой под заданиями и не лезут на кнопки; на широком экране каждая на своём месте */}
      <div className={storm ? `${styles.stack} ${styles.stormy}` : styles.stack}>
        {!storm && info && info.goal !== null ? (
          <div className={styles.card} role="status">
            <small>{t(`interior.isle.section${info.section}`)}</small>
            <p>{t(`interior.isle.${info.fight ? "fight" : "todo"}${info.goal}`)}</p>
            {info.work !== null ? <p className={styles.work}>{t("storm.work", { n: info.work })}</p> : null}
          </div>
        ) : null}
        <KingdomCrewTalk scene={{ sea: info?.sea ?? null, storm, point: story }} parrot={parrot} onParrot={onParrot} />
        {story !== null && !storm ? <p className={styles.story}>{t(`interior.isle.point${story}`)}</p> : null}
      </div>
    </>
  );
}
