"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Dices, Frame, ImagePlus, Images, Lightbulb, LogOut, Magnet, Maximize2, Plus, Minus, Search, SearchX, Trash2, Volume2, VolumeX, WifiOff } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { bibleHref } from "@/components/GuessCharacterMiniGame/guessBible";
import { useAdminAccess } from "@/lib/queries/adminAccess";
import { deletePuzzleImage } from "@/lib/puzzleImages";
import PuzzleBoard, { type PuzzleBoardHandle } from "./PuzzleBoard";
import PuzzleCustomImage from "./PuzzleCustomImage";
import { suggestCharacters } from "./puzzleSearch";
import { formatDuration, placedCount } from "./puzzleView";
import type { PieceCount, PuzzleLang, PuzzleMode, PuzzleSocket } from "./puzzleTypes";
import { usePuzzleSession } from "./usePuzzleSession";
import PuzzlePreviewImage from "./PuzzlePreviewImage";
import { canStartWith, nextRandomStep } from "./puzzleImageHealth";
import styles from "./PuzzleMiniGame.module.scss";
import { useGameAnalytics } from "@/hooks/useGameAnalytics";

type Props = {
  open: boolean;
  roomId: string | null;
  socket: PuzzleSocket | null;
  userId: string;
  peerName: string;
  myName?: string;
  myAvatarUrl?: string | null;
  peerAvatarUrl?: string | null;
  onClose: () => void;
};

const COUNTS: PieceCount[] = [12, 24, 48, 96];
/** Картинка пользователя считается новой первые 24 часа (как на сервере: NEW_IMAGE_WINDOW_MS). */
const NEW_IMAGE_MS = 24 * 60 * 60 * 1000;
const isNewUserImage = (image: { userMade?: boolean; createdAt?: number }) =>
  Boolean(image.userMade && image.createdAt && Date.now() - image.createdAt < NEW_IMAGE_MS);
const modeKey = (roomId: string) => `christapp:puzzle:mode:${roomId}`;
const SOUND_KEY = "christapp:puzzle:sound";

function readMode(roomId: string): PuzzleMode {
  try {
    return window.localStorage.getItem(modeKey(roomId)) === "solo" ? "solo" : "duel";
  } catch {
    return "duel";
  }
}

function writeMode(roomId: string, mode: PuzzleMode) {
  try {
    window.localStorage.setItem(modeKey(roomId), mode);
  } catch {
    // приватний режим — режим просто не запам'ятається
  }
}

function readSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Секундомір партії: свій стан, щоб щосекундний тік не перемальовував усю сцену. Відлік від часу сервера. */
function StageTimer({
  startedAt,
  finishedAt,
  serverTime,
  running,
  label,
}: {
  startedAt: number;
  finishedAt: number | null | undefined;
  serverTime: number | undefined;
  running: boolean;
  label: string;
}) {
  const offsetRef = useRef(0);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (serverTime !== undefined) offsetRef.current = serverTime - Date.now();
  }, [serverTime]);
  useEffect(() => {
    if (!running) return;
    const tick = () => setClock(Date.now() + offsetRef.current);
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [running]);
  const elapsed = Math.max(0, (finishedAt ?? (clock || startedAt)) - startedAt);
  return (
    <span className={styles.timer} aria-label={label}>
      {formatDuration(elapsed)}
    </span>
  );
}

const initialOf = (name: string | undefined) => (name?.trim()[0] ?? "").toUpperCase();

export default function PuzzleMiniGame({
  open,
  roomId,
  socket,
  userId,
  peerName,
  myName,
  myAvatarUrl,
  peerAvatarUrl,
  onClose,
}: Props) {
  useGameAnalytics("puzzle", open);
  const t = useTranslations("puzzle");
  const locale = useLocale();
  const lang: PuzzleLang = locale === "ru" || locale === "en" ? locale : "ua";

  // Режим, у якому гравець був востаннє, — щоб після повернення в чат одразу відкрилась його гра.
  const storedMode = useMemo<PuzzleMode>(() => (open && roomId ? readMode(roomId) : "duel"), [open, roomId]);
  const [modeChoice, setModeChoice] = useState<{ roomId: string; mode: PuzzleMode } | null>(null);
  const mode = modeChoice && modeChoice.roomId === roomId ? modeChoice.mode : storedMode;
  const { session, catalog, connected, select, playImage, setCount, start, again, toLobby, gather, grab, move, drop, cursor } =
    usePuzzleSession({ socket, roomId, open, mode });

  const boardRef = useRef<PuzzleBoardHandle>(null);
  const [showHint, setShowHint] = useState(false);
  const [edgesOnly, setEdgesOnly] = useState(false);
  const [soundOn, setSoundOn] = useState(readSound);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [summaryHidden, setSummaryHidden] = useState(false);
  const [query, setQuery] = useState("");
  const [pickTab, setPickTab] = useState<"random" | "byName">("random");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  // Картины, которые не загрузились (удалены из хранилища и т.п): их не показываем как рабочие и с ними не стартуем.
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(() => new Set());
  const failedInRow = useRef(0);
  const [randomGaveUp, setRandomGaveUp] = useState(false);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
      } catch {
        // не критично
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const phase = session?.phase ?? "lobby";
  const playing = phase === "playing";

  // Підсумок і підтвердження виходу прив'язані до партії: нова партія скидає їх самі.
  const matchKey = session?.puzzle ? `${session.puzzle.seed}:${session.puzzle.startedAt}` : "none";
  const [trackedMatch, setTrackedMatch] = useState(matchKey);
  if (trackedMatch !== matchKey) {
    setTrackedMatch(matchKey);
    setConfirmLeave(false);
    setSummaryHidden(false);
    setShowHint(false);
    setEdgesOnly(false);
  }

  const changeMode = useCallback(
    (next: PuzzleMode) => {
      if (!roomId) return;
      writeMode(roomId, next);
      setModeChoice({ roomId, mode: next });
    },
    [roomId],
  );

  // каталог + картинки користувачів, вибрані чи складані в цій сесії (їх нема в каталозі)
  const extraImages = session?.extraImages;
  const imagesById = useMemo(
    () => new Map([...(catalog?.images ?? []), ...(extraImages ?? [])].map((i) => [i.id, i])),
    [catalog, extraImages],
  );
  const isAdmin = useAdminAccess().can("content.manage");
  const [customView, setCustomView] = useState<"upload" | "mine" | null>(null);
  const charactersById = useMemo(() => new Map((catalog?.characters ?? []).map((c) => [c.id, c])), [catalog]);
  const suggestions = useMemo(
    () => suggestCharacters(catalog?.characters ?? [], query, lang),
    [catalog, query, lang],
  );

  if (!open) return null;

  const onPreviewLoaded = () => {
    failedInRow.current = 0;
    setRandomGaveUp(false);
  };
  /** Превью не загрузилось: для «Случайной» выбираем другую (несколько попыток), иначе показываем заглушку и сообщение. */
  const onPreviewFailed = (url: string) => {
    setFailedUrls((prev) => new Set(prev).add(url));
    if (session?.selection?.mode !== "random") return;
    failedInRow.current += 1;
    if (nextRandomStep(failedInRow.current) === "retry") select("random");
    else setRandomGaveUp(true);
  };
  const pickRandom = () => {
    failedInRow.current = 0;
    setRandomGaveUp(false);
    select("random");
  };

  const solo = mode === "solo";
  const peerId = session?.players.find((id) => id !== userId) ?? null;
  const peerPresent = peerId ? session?.present[peerId] !== false : true;
  const creatorAbsent = session ? !session.present[session.creatorId] : false;
  const canPick = !session || solo || session.creatorId === userId || creatorAbsent;
  const chooserName = session?.creatorId === userId ? t("me") : peerName;
  const selection = session?.selection ?? null;
  const selectedImage = selection ? imagesById.get(selection.imageId) : undefined;
  const selectedCharacter = selection ? charactersById.get(selection.characterId) : undefined;
  const puzzle = session?.puzzle ?? null;
  const puzzleImage = puzzle ? imagesById.get(puzzle.imageId) : undefined;
  const total = puzzle ? puzzle.cols * puzzle.rows : 0;
  const placed = puzzle ? placedCount(puzzle.groups) : 0;
  const reveal = session?.reveal ?? null;

  const imageCaption = (image: { title: string; author: string; year: number; dateLabel?: string; userMade?: boolean; authorName?: string | null }) =>
    image.userMade
      ? image.authorName
        ? t("custom.byAuthor", { author: image.authorName })
        : t("custom.anonymous")
      : t("imageCaption", { title: image.title, author: image.author, year: image.year ? (image.dateLabel ?? image.year) : "" });

  /** Адмін видаляє чужу (чи будь-яку) картинку прямо з гри й одразу обирає іншу випадкову. */
  const adminDelete = async (id: string) => {
    setPendingDelete(null);
    try {
      await deletePuzzleImage(id);
      if (phase === "lobby") select("random");
      else toLobby();
    } catch {
      /* права перевіряє сервер; помилку не показуємо окремо */
    }
  };

  /** Видалення в два кроки прямо в інтерфейсі (без window.confirm). */
  const renderAdminDelete = (id: string) =>
    pendingDelete === id ? (
      <span className={styles.inlineConfirm} role="group" aria-label={t("custom.deleteConfirm")}>
        <span>{t("custom.deleteConfirm")}</span>
        <button type="button" className={styles.linkButton} onClick={() => void adminDelete(id)}>
          {t("custom.deleteYes")}
        </button>
        <button type="button" className={styles.linkButton} onClick={() => setPendingDelete(null)}>
          {t("back")}
        </button>
      </span>
    ) : (
      <button type="button" className={styles.linkButton} onClick={() => setPendingDelete(id)}>
        <Trash2 size={13} aria-hidden /> {t("custom.adminDelete")}
      </button>
    );

  // ───────────── лобі ─────────────

  const renderLobby = () => {
    if (!session || !catalog) return null;
    return (
      <div className={`${styles.lobby} ${!connected ? styles.disabledArea : ""}`} aria-disabled={!connected}>
        <div className={styles.modeSwitch} role="radiogroup" aria-label={t("modeLabel")}>
          {(["duel", "solo"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              className={`${styles.modeButton} ${mode === m ? styles.modeButtonActive : ""}`}
              onClick={() => changeMode(m)}
            >
              {m === "duel" ? t("modeDuel", { name: peerName }) : t("modeSolo")}
            </button>
          ))}
        </div>
        <details className={styles.rules}>
          <summary>{t("rulesTitle")}</summary>
          <p>{t("rules")}</p>
        </details>

        {!canPick ? <p className={styles.waiting}>{t("waitingPick", { name: chooserName })}</p> : null}

        {canPick ? (
          <>
            <p className={styles.lobbyTitle}>{t("chooseImage")}</p>
            <div className={styles.tabs} role="tablist" aria-label={t("chooseImage")}>
              {(["random", "byName"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={pickTab === tab}
                  className={`${styles.tab} ${pickTab === tab ? styles.tabActive : ""}`}
                  onClick={() => setPickTab(tab)}
                >
                  {tab === "random" ? <Dices size={15} aria-hidden /> : <Search size={15} aria-hidden />}
                  {t(tab === "random" ? "tabRandom" : "tabByName")}
                </button>
              ))}
            </div>
            <div className={styles.customRow}>
              <button type="button" className={styles.secondaryButton} onClick={() => setCustomView("upload")}>
                <ImagePlus size={15} aria-hidden /> {t("custom.button")}
              </button>
              <button type="button" className={styles.secondaryButton} onClick={() => setCustomView("mine")}>
                <Images size={15} aria-hidden /> {t("custom.mine")}
              </button>
            </div>
            {pickTab === "random" ? (
              <button type="button" className={styles.secondaryButton} onClick={pickRandom}>
                {selection?.mode === "random" ? t("randomAgain") : t("randomPick")}
              </button>
            ) : (
              <div className={styles.autocomplete}>
                <input
                  type="search"
                  className={styles.search}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchPlaceholder")}
                  aria-autocomplete="list"
                  aria-controls="puzzle-suggestions"
                  autoComplete="off"
                  enterKeyHint="search"
                />
                {query.trim() ? (
                  <ul id="puzzle-suggestions" className={styles.suggestions} role="listbox">
                    {suggestions.map((c) => (
                      <li key={c.id} role="presentation">
                        <button
                          type="button"
                          role="option"
                          aria-selected={selection?.characterId === c.id}
                          className={styles.suggestion}
                          onClick={() => {
                            select("byName", c.id);
                            setQuery("");
                          }}
                        >
                          {c.name[lang]}
                          {c.imageIds.length > 1 ? (
                            <span className={styles.suggestionMeta}>{t("imagesCount", { count: c.imageIds.length })}</span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                    {suggestions.length === 0 ? <li className={styles.emptyState}>
                        <SearchX size={22} aria-hidden />
                        <span>{t("noResults")}</span>
                      </li> : null}
                  </ul>
                ) : null}
              </div>
            )}
          </>
        ) : null}

        {selectedImage?.userMade ? (
          <figure className={styles.preview}>
            <PuzzlePreviewImage src={selectedImage.url} alt={t("custom.previewAlt")} fallbackLabel={t("imageUnavailable")} onLoaded={onPreviewLoaded} onFailed={onPreviewFailed} />
            <figcaption>
              {selection?.mode === "random" && isNewUserImage(selectedImage) ? (
                <span className={styles.newBadge}>
                  {selectedImage.authorName ? t("custom.newFrom", { author: selectedImage.authorName }) : t("custom.newAnonymous")}
                </span>
              ) : null}
              <span className={styles.muted}>{imageCaption(selectedImage)}</span>
              {isAdmin ? renderAdminDelete(selectedImage.id) : null}
            </figcaption>
          </figure>
        ) : null}

        {selectedImage && selectedCharacter ? (
          <figure className={styles.preview}>
            <PuzzlePreviewImage src={selectedImage.url} alt={selectedCharacter.name[lang]} fallbackLabel={t("imageUnavailable")} onLoaded={onPreviewLoaded} onFailed={onPreviewFailed} />
            <figcaption>
              <strong>{selectedCharacter.name[lang]}</strong>
              <span className={styles.muted}>{imageCaption(selectedImage)}</span>
              {canPick && selectedCharacter.imageIds.length > 1 ? (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => select("byName", selectedCharacter.id)}
                >
                  {t("anotherImage")}
                </button>
              ) : null}
            </figcaption>
          </figure>
        ) : null}

        {randomGaveUp ? (
          <p className={styles.muted} role="alert">
            {t("randomFailed")}
          </p>
        ) : null}

        <p className={styles.lobbyTitle}>{t("piecesTitle")}</p>
        <div className={styles.countRow} role="radiogroup" aria-label={t("piecesTitle")}>
          {COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={session.count === n}
              disabled={!canPick}
              className={`${styles.countButton} ${session.count === n ? styles.countButtonActive : ""}`}
              onClick={() => setCount(n)}
            >
              {n}
            </button>
          ))}
        </div>

        {canPick ? (
          <div className={styles.actions}>
            <button type="button" className={styles.primaryButton} disabled={!selection || !canStartWith(selectedImage?.url, failedUrls)} onClick={() => canStartWith(selectedImage?.url, failedUrls) && start()}>
              {t("start")}
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  // ───────────── гра й фінал ─────────────

  const renderStage = () => {
    if (!session || !puzzle || !puzzleImage || !roomId) return null;
    const isDone = phase === "done";
    return (
      <div className={styles.stage} role="dialog" aria-modal="true" aria-label={t("title")}>
        <div className={styles.stageBar}>
          <div className={styles.stageInfo}>
            <span className={styles.progress}>{t("progress", { placed, total })}</span>
            <StageTimer
              startedAt={puzzle.startedAt}
              finishedAt={puzzle.finishedAt}
              serverTime={session.serverTime}
              running={open && playing}
              label={t("timeLabel")}
            />
            {puzzleImage?.userMade && puzzleImage.authorName ? (
              <span className={styles.authorNote}>{t("custom.byAuthor", { author: puzzleImage.authorName })}</span>
            ) : null}
            {!solo && peerId ? (
              <span className={`${styles.peer} ${peerPresent ? styles.peerOnline : ""}`}>
                <i aria-hidden /> {peerName}
              </span>
            ) : null}
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            ×
          </button>
        </div>

        <div className={styles.boardArea}>
        <PuzzleBoard
          ref={boardRef}
          locked={!connected}
          socket={socket}
          roomId={roomId}
          puzzle={puzzle}
          image={puzzleImage}
          done={isDone}
          showHint={showHint}
          edgesOnly={edgesOnly}
          soundOn={soundOn}
          solo={solo}
          userId={userId}
          peerId={peerId}
          meInitial={initialOf(myName)}
          peerInitial={initialOf(peerName)}
          meAvatarUrl={myAvatarUrl}
          peerAvatarUrl={peerAvatarUrl}
          loadingLabel={t("loadingImage")}
          errorLabel={t("imageFailed")}
          ariaLabel={t("title")}
          onGrab={grab}
          onMove={move}
          onDrop={drop}
          onCursor={cursor}
        />
        <div className={styles.zoomControls}>
          <button type="button" className={styles.zoomButton} onClick={() => boardRef.current?.zoomBy(1.4)} aria-label={t("zoomIn")}>
            <Plus size={20} aria-hidden />
          </button>
          <button type="button" className={styles.zoomButton} onClick={() => boardRef.current?.zoomBy(1 / 1.4)} aria-label={t("zoomOut")}>
            <Minus size={20} aria-hidden />
          </button>
        </div>
        </div>

        {!connected ? (
          <p className={styles.offline} role="alert">
            <WifiOff size={14} aria-hidden /> {t("offline")}
          </p>
        ) : null}

        {!isDone && !solo && !peerPresent ? <p className={styles.notice}>{t("peerAway", { name: peerName })}</p> : null}

        {!isDone ? (
          <div className={styles.toolbar} role="toolbar" aria-label={t("toolbar")}>
            <button
              type="button"
              className={`${styles.tool} ${showHint ? styles.toolActive : ""}`}
              aria-pressed={showHint}
              onClick={() => setShowHint((v) => !v)}
            >
              <Lightbulb size={18} aria-hidden />
              <span>{showHint ? t("hideHint") : t("showHint")}</span>
            </button>
            <button
              type="button"
              className={`${styles.tool} ${edgesOnly ? styles.toolActive : ""}`}
              aria-pressed={edgesOnly}
              onClick={() => setEdgesOnly((v) => !v)}
            >
              <Frame size={18} aria-hidden />
              <span>{t("edgesOnly")}</span>
            </button>
            <button type="button" className={styles.tool} disabled={!connected} onClick={gather}>
              <Magnet size={18} aria-hidden />
              <span>{t("gather")}</span>
            </button>
            <button type="button" className={styles.tool} onClick={() => boardRef.current?.resetCamera()}>
              <Maximize2 size={18} aria-hidden />
              <span>{t("fitView")}</span>
            </button>
            <button type="button" className={styles.tool} aria-pressed={!soundOn} onClick={toggleSound}>
              {soundOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
              <span>{soundOn ? t("soundOn") : t("soundOff")}</span>
            </button>
            <button type="button" className={styles.tool} disabled={!connected} onClick={() => setConfirmLeave(true)}>
              <LogOut size={18} aria-hidden />
              <span>{t("leave")}</span>
            </button>
          </div>
        ) : null}

        {confirmLeave && !isDone ? (
          <div className={styles.sheetBackdrop} onClick={() => setConfirmLeave(false)}>
            <div
              className={styles.sheet}
              role="alertdialog"
              aria-modal="true"
              aria-label={t("leave")}
              onClick={(event) => event.stopPropagation()}
            >
              <p>{t("leaveConfirm")}</p>
              <div className={styles.actions}>
                <button type="button" className={styles.dangerButton} disabled={!connected} onClick={toLobby}>
                  {t("leaveYes")}
                </button>
                <button type="button" className={styles.secondaryButton} onClick={() => setConfirmLeave(false)}>
                  {t("back")}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {isDone && reveal ? (
          summaryHidden ? (
            <div className={styles.summaryToggle}>
              <button type="button" className={styles.secondaryButton} onClick={() => setSummaryHidden(false)}>
                {t("showSummary")}
              </button>
            </div>
          ) : (
            <div className={styles.summary} aria-live="polite">
              <h3 className={styles.doneTitle}>{t("doneTitle")}</h3>
              <div className={styles.stats}>
                <span>{t("timeResult", { time: formatDuration(reveal.elapsedMs) })}</span>
                {session.players.map((id) => (
                  <span key={id}>
                    {t("placedBy", { name: id === userId ? t("me") : peerName, count: reveal.placedBy[id] ?? 0 })}
                  </span>
                ))}
              </div>
              {reveal.card ? (
                <div className={styles.card}>
                  <strong>{reveal.card.name[lang]}</strong>
                  <p>{reveal.card.about[lang]}</p>
                  <div className={styles.refs}>
                    {reveal.card.refs.map((ref) => (
                      <Link key={`${ref.book}:${ref.chapter}:${ref.verses}`} href={bibleHref(ref)} className={styles.ref}>
                        {ref.label[lang]}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
              <p className={styles.credit}>
                {reveal.image.userMade ? (
                  imageCaption(reveal.image)
                ) : (
                  <>
                    {t(reveal.image.source === "Wikimedia Commons" ? "creditLine" : "creditLineSource", {
                      author: reveal.image.author,
                      title: reveal.image.title,
                      year: reveal.image.dateLabel ?? reveal.image.year,
                      source: reveal.image.source,
                      license: reveal.image.license,
                    })}{" "}
                    <a href={reveal.image.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {t("creditLink")}
                    </a>
                  </>
                )}
                {reveal.image.userMade && isAdmin ? (
                  <>
                    {" "}
                    {renderAdminDelete(reveal.image.id)}
                  </>
                ) : null}
              </p>
              <div className={styles.actions}>
                <button type="button" className={styles.primaryButton} onClick={again}>
                  {t("again")}
                </button>
                <button type="button" className={styles.secondaryButton} onClick={toLobby}>
                  {t("other")}
                </button>
                <button type="button" className={styles.linkButton} onClick={() => setSummaryHidden(true)}>
                  {t("viewPicture")}
                </button>
              </div>
            </div>
          )
        ) : null}
      </div>
    );
  };

  const showStage = session && catalog && (phase === "playing" || phase === "done");
  if (showStage) return renderStage();

  return (
    <>
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={t("title")}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.topRow}>
          <p className={styles.title}>{t("title")}</p>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            ×
          </button>
        </div>
        {!connected ? (
          <p className={styles.offline} role="alert">
            <WifiOff size={14} aria-hidden /> {t("offline")}
          </p>
        ) : null}
        {!session || !catalog ? <p className={styles.waiting}>{t("connecting")}</p> : renderLobby()}
      </div>
    </div>
    {customView ? (
      <PuzzleCustomImage
        mode={customView}
        onClose={() => setCustomView(null)}
        onUploaded={() => undefined}
        canPlay={connected && canPick && phase === "lobby"}
        onPlay={playImage}
      />
    ) : null}
    </>
  );
}
