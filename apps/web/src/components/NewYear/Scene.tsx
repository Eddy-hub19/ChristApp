"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Gift, MessageSquareHeart, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import AvatarWithFallback from "@/components/AvatarWithFallback/AvatarWithFallback";
import { LiveEffectsStage } from "@/components/LiveEffects/LiveEffectsStage";
import { useFullscreenMode } from "@/contexts/TabBarOverlayContext";
import { holdGlobalStage, type ActiveEffect } from "@/lib/liveEffects";
import { DESIGNS, SLOTS, WISH_MAX, type EventApi, type EventState, type ItemInfo, type Kind, type Me, type MyItem, type Owner, type Point, type TreeItem, type Wish } from "@/lib/newYear";
import { usePlayer } from "@/providers/playerContext";
import { ArtDefs, VillageArt } from "./art";
import { chime, fanfare, MUSIC_SRC, tick } from "./audio";
import Fireworks from "./Fireworks";
import Tree from "./Tree";
import s from "./NewYear.module.scss";

const EFFECTS: ActiveEffect[] = [
  { id: "snow", intensity: 55, speed: 80, opacity: 90 },
  { id: "fireflies", intensity: 30, speed: 70, opacity: 70 },
];
const SOUND_KEY = "christapp:newYear:sound";
const KINDS: Kind[] = ["toy", "gift", "garland"];

type Props = { state: EventState; me: Me; items: TreeItem[]; api: EventApi; onPlaced: (item: MyItem) => void; onClose: () => void };

const pad = (n: number) => String(n).padStart(2, "0");

/** Время по серверу: часы устройства не участвуют. */
function useNow(offset: number) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + offset), 250);
    return () => window.clearInterval(timer);
  }, [offset]);
  return now;
}

function useSound() {
  const { isPlaying } = usePlayer();
  const [on, setOn] = useState(() => {
    try {
      return window.localStorage.getItem(SOUND_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const music = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // своя музыка человека важнее праздничной
    if (!on || isPlaying) return;
    const audio = (music.current ??= new Audio(MUSIC_SRC));
    audio.loop = true;
    audio.volume = 0.35;
    const play = () => {
      if (!document.hidden) void audio.play().catch(() => {});
    };
    // iOS не пускает звук без касания: пробуем сразу и по первому нажатию
    play();
    const visibility = () => (document.hidden ? audio.pause() : play());
    window.addEventListener("pointerdown", play);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pointerdown", play);
      document.removeEventListener("visibilitychange", visibility);
      audio.pause();
    };
  }, [on, isPlaying]);

  const toggle = () => {
    setOn((v) => {
      try {
        window.localStorage.setItem(SOUND_KEY, v ? "0" : "1");
      } catch {
        /* не запоминаем */
      }
      return !v;
    });
  };
  return { on, toggle };
}

function Person({ owner, fallback }: { owner: Owner | null; fallback: string }) {
  return (
    <span className={s.person}>
      {owner ? (
        <AvatarWithFallback src={owner.avatarUrl} initials={owner.name.slice(0, 1).toUpperCase()} colorSeed={owner.name} width={28} height={28} imageClassName={s.avatar} fallbackClassName={s.avatar} fallbackTint="always" loading="lazy" />
      ) : null}
      <span>{owner?.name ?? fallback}</span>
    </span>
  );
}

function Wishes({ api, onClose }: { api: EventApi; onClose: () => void }) {
  const t = useTranslations("newYear");
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [cursor, setCursor] = useState<string | null>("");
  const [reported, setReported] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const more = (from: string) => {
    setBusy(true);
    api
      .wishes(from)
      .then((page) => {
        setWishes((list) => (from ? [...list, ...page.wishes] : page.wishes));
        setCursor(page.nextCursor);
      })
      .catch(() => setCursor(null))
      .finally(() => setBusy(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => more(""), []);

  return (
    <aside className={s.panel} aria-label={t("wishesTitle")}>
      <header>
        <strong>{t("wishesTitle")}</strong>
        <button type="button" onClick={onClose} aria-label={t("close")}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <ul>
        {wishes.map((w) => (
          <li key={w.id}>
            <svg width="40" height="40" aria-hidden>
              <use href={`#ny-${w.design}`} width="40" height="40" />
            </svg>
            <div>
              <Person owner={w.author} fallback={t("anonymous")} />
              <p>{w.wish}</p>
              {!w.mine ? (
                <button
                  type="button"
                  className={s.link}
                  disabled={reported.includes(w.id)}
                  onClick={() => void api.report(w.id).then(() => setReported((list) => [...list, w.id]))}
                >
                  {t(reported.includes(w.id) ? "reported" : "report")}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {!busy && !wishes.length ? <p>{t("noWishes")}</p> : null}
      {cursor ? (
        <button type="button" className={s.ghost} disabled={busy} onClick={() => more(cursor)}>
          {t("more")}
        </button>
      ) : null}
    </aside>
  );
}

export default function Scene({ state, me, items, api, onPlaced, onClose }: Props) {
  const t = useTranslations("newYear");
  const now = useNow(state.offset);
  const sound = useSound();
  useFullscreenMode(true);
  useEffect(() => holdGlobalStage(), []);
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const layout = state.layout!;
  const left = Math.max(0, new Date(state.greetingAt).getTime() - now);
  const celebrating = left === 0;
  const seconds = Math.ceil(left / 1000);
  const lastTen = seconds > 0 && seconds <= 10;

  const [tab, setTab] = useState<Kind | null>(null);
  const [design, setDesign] = useState<string | null>(null);
  const [wishText, setWishText] = useState(() => me.items.find((i) => i.kind === "gift")?.text ?? "");
  const [moving, setMoving] = useState<MyItem | null>(null);
  const [card, setCard] = useState<{ item: TreeItem; info: ItemInfo | null } | null>(null);
  const [wishes, setWishes] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showName, setShowName] = useState(me.showName);
  const [greeting, setGreeting] = useState(celebrating && me.seenGreeting ? "hidden" : "waiting");

  const mine = useMemo(() => new Set(me.items.map((i) => i.id)), [me.items]);
  const myOwn = (id: string) => me.items.find((i) => i.id === id);
  const used = (kind: Kind) => me.items.filter((i) => i.kind === kind).length;
  const zones = Math.max(1, ...items.map((i) => i.zone + 1));
  const [zone, setZone] = useState(() => me.items[0]?.zone ?? 0);
  const shown = items.filter((i) => i.zone === zone);

  // полночь: фанфары, через несколько секунд - поздравление; просмотр запоминается отдельно
  useEffect(() => {
    if (!celebrating || greeting !== "waiting") return;
    if (sound.on) fanfare();
    const timer = window.setTimeout(() => {
      setGreeting("shown");
      void api.updateMe({ seenGreeting: true }).catch(() => {});
    }, 6000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrating]);

  useEffect(() => {
    if (lastTen && sound.on) tick();
  }, [seconds, lastTen, sound.on]);

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), 4500);
    return () => window.clearTimeout(timer);
  }, [note]);

  const place = async (kind: Kind, slot: number, nextDesign: string, at?: Point) => {
    if (busy) return false;
    setBusy(true);
    try {
      const item = await api.place({ kind, slot, design: nextDesign, ...(at ? { zone, x: at.x, y: at.y } : {}), ...(kind === "gift" ? { wish: wishText } : {}) });
      onPlaced(item);
      setZone(item.zone);
      setFresh(item.id);
      setMoving(null);
      setCard(null);
      setDesign(null);
      if (sound.on) chime();
      return true;
    } catch (e) {
      const code = e instanceof Error ? e.message : "failed";
      setNote(t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.failed"));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const freeSlot = (kind: Kind) => Array.from({ length: SLOTS[kind] }, (_, i) => i).find((i) => !me.items.some((x) => x.kind === kind && x.slot === i));

  /** Выбранное украшение на ёлку: в точку нажатия или автоматически. */
  const hang = (at?: Point) => {
    if (moving) return void place(moving.kind, moving.slot, moving.design, at);
    if (!tab || !design) return setCard(null);
    const slot = freeSlot(tab);
    // подарок и гирлянда по одной: новый выбор заменяет прежний
    if (slot === undefined && tab === "toy") return setNote(t("allUsed", { count: SLOTS.toy }));
    void place(tab, slot ?? 0, design, at);
  };

  const pick = (item: TreeItem) => {
    setCard({ item, info: null });
    api
      .item(item.id)
      .then((info) => setCard((c) => (c?.item.id === item.id ? { item, info } : c)))
      .catch(() => setCard(null));
  };

  const d = Math.floor(left / 86_400_000);
  const clock = [Math.floor((left % 86_400_000) / 3_600_000), Math.floor((left % 3_600_000) / 60_000), Math.floor((left % 60_000) / 1000)].map(pad).join(" : ");
  const count = (kind: Kind) => items.filter((i) => i.kind === kind).length;
  const own = card ? myOwn(card.item.id) : undefined;

  return createPortal(
    <div className={s.scene} role="dialog" aria-modal="true" aria-label={t("title")} data-celebrate={celebrating || undefined}>
      <ArtDefs />
      <VillageArt className={s.village} />
      <LiveEffectsStage effects={EFFECTS} scope="screen" className={s.effects} />
      {celebrating ? <Fireworks className={s.fireworks} /> : null}

      <header className={s.head}>
        <button type="button" className={s.round} onClick={sound.toggle} aria-pressed={sound.on} aria-label={t("sound")}>
          {sound.on ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
        </button>
        <div className={s.countdown}>
          {celebrating ? (
            <h2>{t("happy")}</h2>
          ) : (
            <>
              <small>{t("until")}</small>
              <b>{d > 0 ? `${t("days", { count: d })} ${clock}` : clock}</b>
            </>
          )}
        </div>
        <button type="button" className={s.round} onClick={onClose} aria-label={t("close")}>
          <X size={18} aria-hidden />
        </button>
      </header>

      <ul className={s.stats}>
        <li>{t("participants", { count: state.stats?.participants ?? 0 })}</li>
        <li>{t("toys", { count: count("toy") })}</li>
        <li>{t("gifts", { count: count("gift") })}</li>
        <li>{t("garlands", { count: count("garland") })}</li>
      </ul>

      <Tree
        items={shown}
        layout={layout}
        mine={mine}
        fresh={fresh}
        lit={celebrating}
        onPick={(item) => (moving ? setNote(t("tapPlace")) : pick(item))}
        onPoint={hang}
        onDrag={(item, at) => {
          const found = myOwn(item.id);
          if (found) void place(found.kind, found.slot, found.design, at);
        }}
      />

      {zones > 1 ? (
        <nav className={s.zones}>
          <button type="button" disabled={zone === 0} onClick={() => setZone(zone - 1)} aria-label={t("prevTree")}>
            <ChevronLeft size={16} aria-hidden />
          </button>
          <span>{t("treeNumber", { n: zone + 1, total: zones })}</span>
          <button type="button" disabled={zone >= zones - 1} onClick={() => setZone(zone + 1)} aria-label={t("nextTree")}>
            <ChevronRight size={16} aria-hidden />
          </button>
        </nav>
      ) : null}

      {lastTen ? (
        <div key={seconds} className={s.final} aria-live="assertive">
          {seconds}
        </div>
      ) : null}
      {note ? <p className={s.note} role="status">{note}</p> : null}
      {moving ? (
        <p className={s.note} role="status">
          {t("tapPlace")}{" "}
          <button type="button" className={s.link} onClick={() => setMoving(null)}>
            {t("cancel")}
          </button>
        </p>
      ) : null}

      {card ? (
        <div className={s.card}>
          <svg width="56" height="56" aria-hidden>
            <use href={`#ny-${card.item.design}`} width="56" height="56" />
          </svg>
          <div>
            <strong>{t(`designs.${card.item.design}`)}</strong>
            {card.info ? <Person owner={card.info.owner} fallback={t("anonymous")} /> : <span>…</span>}
            {card.info?.wish ? <p>{card.info.wish}</p> : null}
            {own ? (
              <div className={s.row}>
                <button
                  type="button"
                  className={s.ghost}
                  onClick={() => {
                    setMoving(own);
                    setCard(null);
                  }}
                >
                  {t("move")}
                </button>
                <button
                  type="button"
                  className={s.ghost}
                  disabled={!design || tab !== own.kind || busy}
                  onClick={() => design && void place(own.kind, own.slot, design)}
                >
                  {t("replace")}
                </button>
              </div>
            ) : null}
          </div>
          <button type="button" className={s.round} onClick={() => setCard(null)} aria-label={t("close")}>
            <X size={16} aria-hidden />
          </button>
        </div>
      ) : null}

      <footer className={s.dock}>
        {tab ? (
          <div className={s.catalog}>
            <div className={s.designs} role="listbox" aria-label={t(`tabs.${tab}`)}>
              {DESIGNS[tab].map((name) => (
                <button
                  key={name}
                  type="button"
                  role="option"
                  aria-selected={design === name}
                  aria-label={t(`designs.${name}`)}
                  title={t(`designs.${name}`)}
                  draggable
                  onDragStart={() => setDesign(name)}
                  onClick={() => setDesign(design === name ? null : name)}
                >
                  <svg width="46" height="46" aria-hidden>
                    <use href={`#ny-${name}`} width="46" height="46" />
                  </svg>
                </button>
              ))}
            </div>
            {tab === "gift" ? <textarea className={s.wish} rows={2} maxLength={WISH_MAX} value={wishText} placeholder={t("wishPlaceholder")} onChange={(e) => setWishText(e.target.value)} /> : null}
            <div className={s.row}>
              <span>{t("progress", { used: used(tab), total: SLOTS[tab] })}</span>
              <button type="button" className={s.primary} disabled={!design || busy} onClick={() => hang()}>
                <Sparkles size={15} aria-hidden /> {t("auto")}
              </button>
              {tab === "gift" && used("gift") ? (
                <button
                  type="button"
                  className={s.ghost}
                  disabled={busy}
                  onClick={() => {
                    const gift = me.items.find((i) => i.kind === "gift")!;
                    void place("gift", 0, gift.design).then((ok) => ok && setNote(t("wishSaved")));
                  }}
                >
                  {t("saveWish")}
                </button>
              ) : null}
            </div>
            <label className={s.check}>
              <input
                type="checkbox"
                checked={showName}
                onChange={(e) => {
                  setShowName(e.target.checked);
                  void api.updateMe({ showName: e.target.checked }).catch(() => {});
                }}
              />
              {t("showName")}
            </label>
          </div>
        ) : null}
        <div className={s.tabs}>
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={tab === kind}
              onClick={() => {
                setTab(tab === kind ? null : kind);
                setDesign(null);
              }}
            >
              {t(`tabs.${kind}`)}
              <b>
                {used(kind)}/{SLOTS[kind]}
              </b>
            </button>
          ))}
          <button type="button" onClick={() => setWishes(true)}>
            <MessageSquareHeart size={16} aria-hidden />
            {t("wishesShort")}
          </button>
          {celebrating && greeting === "hidden" ? (
            <button type="button" onClick={() => setGreeting("shown")}>
              <Gift size={16} aria-hidden />
              {t("greetingShort")}
            </button>
          ) : null}
        </div>
      </footer>

      {wishes ? <Wishes api={api} onClose={() => setWishes(false)} /> : null}

      {celebrating && greeting === "shown" ? (
        <div className={s.greetingBack}>
          <article className={s.greeting}>
            <h2>{t("happy")}</h2>
            {(["greetingHello", "greeting1", "greeting2", "greeting3"] as const).map((key) => (
              <p key={key}>{t(key)}</p>
            ))}
            <p>
              <b>{t("greetingBless")}</b>
              <br />
              {t("greetingSign")}
            </p>
            <blockquote>
              {t("verse")}
              <cite>{t("verseRef")}</cite>
            </blockquote>
            <button type="button" className={s.primary} onClick={() => setGreeting("hidden")}>
              {t("toTree")}
            </button>
          </article>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
