"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Sheet from "@/components/Cinema/Sheet";
import s from "./Channels.module.scss";

const RULES = ["responsibility", "rights", "forbidden", "moderation"] as const;

/** Общие правила использования каналов: ссылка и окно с текстом. Ничего не блокирует. */
export default function ChannelRules() {
  const t = useTranslations("channels.rules");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={s.rulesLink} onClick={() => setOpen(true)}>
        {t("link")}
      </button>
      {open ? (
        <Sheet open title={t("title")} onClose={() => setOpen(false)}>
          <div className={s.form}>
            <ul className={s.rulesList}>
              {RULES.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
