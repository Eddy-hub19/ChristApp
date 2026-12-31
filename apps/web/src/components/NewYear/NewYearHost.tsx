"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useOnboardingBusy } from "@/components/Onboarding/onboardingBus";
import { usePresenceSocket } from "@/components/PresenceSocket/PresenceSocket";
import { usePathname } from "@/i18n/navigation";
import { isFullscreenPath } from "@/lib/fullscreenRoutes";
import { newYearFetch, newYearKeys, serverApi, setEventOpen, useEventOpen, type EventApi, type EventState, type MyItem, type TreeItem } from "@/lib/newYear";
import { useEventState } from "./useEventState";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export default function NewYearHost() {
  const state = useEventState();
  const open = useEventOpen();
  const busy = useOnboardingBusy();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { socket } = usePresenceSocket();
  const live = state?.phase === "live";

  const tree = useQuery({
    queryKey: newYearKeys.tree,
    queryFn: () => newYearFetch<TreeItem[]>("/tree"),
    enabled: live && open,
    // подстраховка, если сокет моргнул
    refetchInterval: 90_000,
  }).data;

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: newYearKeys.state }), [qc]);

  useEffect(() => {
    if (!socket) return;
    const patch = (item: TreeItem) =>
      qc.setQueryData<TreeItem[]>(newYearKeys.tree, (list) => (list ? [...list.filter((i) => i.id !== item.id), item] : list));
    const removed = ({ id }: { id: string }) => {
      qc.setQueryData<TreeItem[]>(newYearKeys.tree, (list) => list?.filter((i) => i.id !== id));
      void refresh();
    };
    const schedule = () => void refresh();
    socket.on("newyear:item", patch);
    socket.on("newyear:removed", removed);
    socket.on("newyear:schedule", schedule);
    return () => {
      socket.off("newyear:item", patch);
      socket.off("newyear:removed", removed);
      socket.off("newyear:schedule", schedule);
    };
  }, [socket, qc, refresh]);

  // тем, кто уже в приложении, событие открывается в секунду старта
  useEffect(() => {
    if (state?.phase !== "upcoming") return;
    const wait = new Date(state.startsAt).getTime() - (Date.now() + state.offset);
    if (wait > 2 ** 31 - 1) return;
    const timer = window.setTimeout(() => void refresh(), Math.max(1000, wait + 500));
    return () => window.clearTimeout(timer);
  }, [state, refresh]);

  // сами открываемся один раз: при запуске и ещё раз к поздравлению
  // закрытое человеком не открываем заново в этой же сессии
  const opened = useRef({ intro: false, greeting: false });
  useEffect(() => {
    if (!state?.me || busy || open || isFullscreenPath(pathname)) return;
    const { seenIntro, seenGreeting } = state.me;
    const greetingIn = new Date(state.greetingAt).getTime() - (Date.now() + state.offset);
    const show = () => {
      opened.current.intro = true;
      if (new Date(state.greetingAt).getTime() - (Date.now() + state.offset) <= 15_000) opened.current.greeting = true;
      setEventOpen(true);
      void serverApi.updateMe({ seenIntro: true }).then(refresh).catch(() => {});
    };
    if ((!seenIntro && !opened.current.intro) || (!seenGreeting && !opened.current.greeting && greetingIn <= 0)) {
      show();
      return;
    }
    if (seenGreeting || opened.current.greeting || greetingIn > 2 ** 31 - 1) return;
    // за 15 секунд до полуночи, чтобы застать отсчёт
    const timer = window.setTimeout(show, Math.max(0, greetingIn - 15_000));
    return () => window.clearTimeout(timer);
  }, [state, busy, open, pathname, refresh]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setEventOpen(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  const api = useMemo<EventApi>(() => ({ ...serverApi, updateMe: (patch) => serverApi.updateMe(patch).then(refresh) }), [refresh]);

  const placed = useCallback(
    (item: MyItem) => {
      qc.setQueriesData<EventState>({ queryKey: newYearKeys.state }, (old) =>
        old?.me ? { ...old, me: { ...old.me, items: [...old.me.items.filter((i) => i.id !== item.id), item] } } : old,
      );
      qc.setQueryData<TreeItem[]>(newYearKeys.tree, (list) => [...(list ?? []).filter((i) => i.id !== item.id), item]);
      void refresh();
    },
    [qc, refresh],
  );

  if (!open || !live || !state?.me || !state.layout) return null;
  return <Scene state={state} me={state.me} items={tree ?? state.me.items} api={api} onPlaced={placed} onClose={() => setEventOpen(false)} />;
}
