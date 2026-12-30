"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { History, MessageCircleMore, PenLine } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { useOnboardingBusy } from "@/components/Onboarding/onboardingBus";
import { useAuth } from "@/hooks/useAuth";
import { closeFeedback, dropFeedbackPrompt, feedbackFetch, openFeedback, useFeedbackUi } from "@/lib/feedback";
import FeedbackForm from "./FeedbackForm";
import MyFeedbackList from "./MyFeedbackList";
import s from "./Feedback.module.scss";

/** «Как тебе обновление?»: сервер разрешает показ один раз на версию и аккаунт. */
function UpdatePrompt({ version }: { version: number }) {
  const t = useTranslations("feedback.prompt");
  const busy = useOnboardingBusy();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (busy) return;
    let alive = true;
    feedbackFetch<{ show: boolean }>("/prompt", { version })
      .then((r) => {
        if (!alive) return;
        if (r.show) setShow(true);
        else dropFeedbackPrompt();
      })
      .catch(() => alive && dropFeedbackPrompt());
    return () => {
      alive = false;
    };
  }, [version, busy]);

  if (!show || busy) return null;
  return (
    <div className={s.prompt} role="dialog" aria-label={t("title")}>
      <span className={s.promptIcon}>
        <MessageCircleMore size={20} aria-hidden />
      </span>
      <div>
        <strong>{t("title")}</strong>
        <p>{t("text")}</p>
        <div className={s.row}>
          <button type="button" className={s.send} onClick={() => openFeedback("new", version)}>
            {t("leave")}
          </button>
          <button type="button" className={s.ghost} onClick={dropFeedbackPrompt}>
            {t("later")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Modal({ account, tab, version }: { account: string; tab: "new" | "mine"; version: number | null }) {
  const t = useTranslations("feedback");
  const [view, setView] = useState<"new" | "mine" | "sent">(tab);

  return (
    <Sheet open fullscreenOnMobile className={s.modal} title={view === "mine" ? t("mine") : t("title")} onClose={closeFeedback}>
      {view === "sent" ? (
        <div className={s.success} role="status">
          <span aria-hidden>❤️</span>
          <p>{t("thanks")}</p>
          <button type="button" className={s.ghost} onClick={closeFeedback}>
            {t("close")}
          </button>
        </div>
      ) : (
        <>
          <div className={s.top}>
            <p>{view === "new" ? t("subtitle") : ""}</p>
            <button type="button" className={s.ghost} onClick={() => setView(view === "new" ? "mine" : "new")}>
              {view === "new" ? <History size={14} aria-hidden /> : <PenLine size={14} aria-hidden />}
              {view === "new" ? t("mine") : t("write")}
            </button>
          </div>
          {view === "new" ? <FeedbackForm account={account} version={version} onSent={() => setView("sent")} /> : <MyFeedbackList account={account} />}
        </>
      )}
    </Sheet>
  );
}

export default function FeedbackHost() {
  const { user } = useAuth();
  const ui = useFeedbackUi();

  // переход из уведомления: /chat?feedback=mine
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("feedback") !== "mine") return;
    url.searchParams.delete("feedback");
    window.history.replaceState(window.history.state, "", url);
    openFeedback("mine");
  }, []);

  if (!user) return null;
  return (
    <>
      {ui.open ? <Modal key={ui.open} account={user.username} tab={ui.open} version={ui.version} /> : null}
      {ui.promptFor && !ui.open ? <UpdatePrompt key={ui.promptFor} version={ui.promptFor} /> : null}
    </>
  );
}
