"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { ADVANCED_CHAPTER, CART_MAX_LEVEL, CHEST, SITE_STORAGE, scaled, storeResOf } from "./kingdomMap";
import { cartPreview } from "./kingdomCart";
import { chestPreview } from "./kingdomChest";
import { countCodes, countOf, stashLimits, storeLimits } from "./kingdomStashLogic";
import { playSfx } from "./kingdomSound";
import type { KingdomWorld } from "./kingdomWorld";
import ps from "./KingdomPanel.module.scss";
import s from "./KingdomStash.module.scss";

/** Действия панели: всё уходит на сервер, он перепроверяет уровень, места и дальность. */
export interface StashApi {
  cartPut(code: string, n?: number): void;
  cartTake(code: string, n?: number): void;
  chestPut(id: number, code: string, n?: number): void;
  chestTake(id: number, code: string, n?: number): void;
  chestUp(id: number, level: number): void;
  use(site: number, op: string, a?: string | number, b?: string | number): void;
}

/** Кэшированная картинка телеги/сундука (готовит модуль рисования) копируется в свой canvas. */
function Preview({ kind, level, className }: { kind: "cart" | "chest"; level?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const src = kind === "cart" ? cartPreview(level ?? 1) : chestPreview();
    cv.width = src.width;
    cv.height = src.height;
    const c = cv.getContext("2d");
    c?.clearRect(0, 0, cv.width, cv.height);
    c?.drawImage(src, 0, 0);
  }, [kind, level]);
  return <canvas ref={ref} className={className ?? s.preview} aria-hidden />;
}

function useTick(ms = 250) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((v) => v + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** Блок «Улучшить телегу»: уровень, вместимость, цена, наличие на складе, картинка следующего уровня. */
export function CartUpgradeBox({ world, site, onUse, emoji }: { world: KingdomWorld; site: number; onUse: StashApi["use"]; emoji: Record<string, string> }) {
  const t = useTranslations("kingdom");
  useTick();
  const u = world.cartUpgrade(site);
  if (!world.cart) return null;
  const hint = u.state === "far" ? t("cart.driveToForge") : u.state === "poor" ? t("cart.needMore") : u.state === "none" ? t("cart.needForge") : "";
  return (
    <div className={s.upg} aria-label={t("cart.upgrade")}>
      <Preview kind="cart" level={u.maxed ? u.level : u.level + 1} />
      <div className={s.upgText}>
        <b>{t("cart.upgrade")}</b>
        <span>{t("cart.level", { n: u.level })} · {t("cart.capNow", { n: u.cap })}</span>
        {u.maxed ? (
          <span className={ps.max}>{t("cart.maxLevel")}</span>
        ) : (
          <>
            <span>{t("cart.upgradeTo", { n: u.level + 1 })} · {t("cart.capNext", { n: u.nextCap })}</span>
            <span className={ps.costs}>
              {u.cost.map(([c, n]) => {
                const have = world.store[c] ?? 0;
                return (
                  <span key={c} className={`${ps.cost} ${have >= n ? ps.costOk : ps.costLack}`}>
                    {emoji[c]} {t(`res.${c}`)} {have}/{n}
                  </span>
                );
              })}
            </span>
          </>
        )}
      </div>
      {u.maxed ? null : (
        <div className={s.upgAct}>
          <button type="button" className={ps.small} disabled={u.state !== "ok" || site < 0} onClick={() => onUse(site, "U", u.level + 1)}>
            {t("cart.upgrade")}
          </button>
          {hint ? <small className={ps.dim}>{hint}</small> : <small className={ps.dim}>{t("panel.fromStorage")}</small>}
        </div>
      )}
    </div>
  );
}

interface Props {
  world: KingdomWorld;
  kind: "cart" | "chest";
  /** Сундук: его id. */
  chestId?: number;
  api: StashApi;
  emoji: Record<string, string>;
  onClose: () => void;
  /** Встроено в панель склада (без своей рамки и заголовка). */
  embedded?: boolean;
}

/** Одна панель хранилища: телега и переносной сундук. Положить/забрать выбранное число, всё сразу, перенос склад - телега. */
export default function KingdomStash({ world, kind, chestId = 0, api, emoji, onClose, embedded }: Props) {
  const t = useTranslations("kingdom");
  useTick();
  const [amount, setAmount] = useState(1);
  const [pick, setPick] = useState<"bag" | "store">("bag");
  const cartKind = kind === "cart";
  const chest = cartKind ? undefined : world.chestById(chestId);
  const me = world.me;

  // крышка и звук: панель сундука = открытый сундук
  useEffect(() => {
    if (cartKind || !chestId) return;
    world.setChestOpen(chestId, performance.now());
    playSfx("chestOpen");
    return () => {
      world.setChestOpen(0, performance.now());
      playSfx("chestClose");
    };
  }, [world, cartKind, chestId]);

  const gone = cartKind
    ? !embedded && !world.atCart()
    : !chest || chest.carrier >= 0 || !me || me.hp <= 0 || me.boat > 0 || Math.hypot(chest.x - me.x, chest.y - me.y) > CHEST.reach + 24;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  if (gone || (cartKind && !world.cart)) return null;

  const cargo = cartKind ? world.cart!.cargo : chest!.cargo;
  const chestLv = chest?.lv ?? 1;
  const cap = cartKind ? world.cartCap() : CHEST.levels[chestLv - 1].cap;
  const nextChest = !cartKind && world.chapter >= ADVANCED_CHAPTER ? CHEST.levels[chestLv] : undefined;
  const upCost = nextChest ? (Object.entries(nextChest.cost).map(([c, k]) => [c, scaled(k, world.solo)]) as [string, number][]) : [];
  const free = Math.max(0, cap - cargo.length);
  const locked = cartKind && world.cartTakeLocked();
  const atStore = cartKind && world.cartAtStore();
  const mode = atStore ? pick : "bag";
  const bag = world.rucksack();
  const bagFree = world.bagFree;
  const storeFree = Math.max(0, world.storeCap - world.stored);
  const inside = countCodes(cargo);
  const codes: string[] = inside.map(([c]) => c);
  const extra = mode === "bag" ? bag.map(([c]) => c) : storeResOf(world.chapter).filter(({ code }) => (world.store[code] ?? 0) > 0).map(({ code }) => code);
  for (const c of extra) if (!codes.includes(c)) codes.push(c);
  const maxAmount = Math.max(1, Math.min(cap, 99));
  const n = Math.max(1, Math.min(maxAmount, amount));
  const bagTotal = world.carried;

  const put = (code: string, k: number) => (cartKind ? api.cartPut(code, k) : api.chestPut(chestId, code, k));
  const take = (code: string, k: number) => (cartKind ? api.cartTake(code, k) : api.chestTake(chestId, code, k));
  const putAll = () => (cartKind ? api.cartPut("*") : api.chestPut(chestId, "*"));
  const takeAll = () => (cartKind ? api.cartTake("*") : api.chestTake(chestId, "*"));
  const loadAll = () => {
    let room = free;
    for (const code of codes) {
      const k = Math.min(world.store[code] ?? 0, room);
      if (k <= 0) continue;
      api.use(SITE_STORAGE, "c+", code, k);
      room -= k;
    }
  };

  const putAllN = Math.min(bagTotal, free);
  const takeAllN = locked ? 0 : Math.min(cargo.length, bagFree);
  const loadAllN = Math.min(codes.reduce((a, c) => a + (world.store[c] ?? 0), 0), free);
  const unloadAllN = Math.min(cargo.length, storeFree);

  const body = (
    <div className={`${s.box} ${embedded ? s.embedded : ""}`}>
      <div className={ps.meter} role="meter" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={cargo.length} aria-label={t("stash.fill")}>
        <span style={{ width: `${Math.min(100, (100 * cargo.length) / Math.max(1, cap))}%` }} />
        <b>{cargo.length} / {cap}</b>
      </div>
      {cartKind ? (
        <div className={s.sub}>
          <span>{t("cart.level", { n: world.cartLevel })}</span>
          <span>{t("cart.capNow", { n: cap })}</span>
          {world.cartLevel < CART_MAX_LEVEL ? <span>{t("cart.capNext", { n: world.cartUpgrade().nextCap })}</span> : <b>{t("cart.maxLevel")}</b>}
        </div>
      ) : (
        <div className={s.sub}>
          <span>{t("chest.level", { n: chestLv })}</span>
          <span>{t("chest.hint", { n: cap })}</span>
          {chestLv >= CHEST.flyLevel ? <span>{t("chest.flyOk")}</span> : null}
          {nextChest ? (
            <button type="button" className={s.mode} disabled={!upCost.every(([c, k]) => (world.store[c] ?? 0) >= k)} onClick={() => api.chestUp(chestId, chestLv + 1)}>
              {t("chest.upgrade", { n: chestLv + 1 })} · {upCost.map(([c, k]) => `${k} ${emoji[c]}`).join(" ")}
            </button>
          ) : null}
        </div>
      )}
      {atStore ? (
        <div className={s.modes} role="tablist">
          {(["bag", "store"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={`${s.mode} ${mode === m ? s.modeOn : ""}`} onClick={() => setPick(m)}>
              {t(m === "bag" ? "stash.modeBag" : "stash.modeStore")}
            </button>
          ))}
        </div>
      ) : null}
      <div className={s.amount}>
        <button type="button" className={s.step} disabled={n <= 1} onClick={() => setAmount(n - 1)} aria-label="-">−</button>
        <input type="range" min={1} max={maxAmount} value={n} onChange={(e) => setAmount(Number(e.currentTarget.value))} aria-label={t("stash.amount")} />
        <button type="button" className={s.step} disabled={n >= maxAmount} onClick={() => setAmount(n + 1)} aria-label="+">+</button>
        <input type="number" min={1} max={maxAmount} value={n} onChange={(e) => setAmount(Math.max(1, Math.min(maxAmount, Math.floor(Number(e.currentTarget.value)) || 1)))} aria-label={t("stash.amount")} />
      </div>
      {codes.length === 0 ? <p className={s.empty}>{t("stash.empty")}</p> : null}
      <ul className={s.list}>
        {codes.map((code) => {
          const inN = countOf(cargo, code);
          if (mode === "bag") {
            const bagHave = bag.find(([c]) => c === code)?.[1] ?? 0;
            const lim = stashLimits({ free, bagFree, bagHave, inside: inN, takeLocked: locked });
            return (
              <li key={code} className={s.item}>
                <span className={s.name}>
                  <span>{emoji[code]} {t(`res.${code}`)} <b>×{inN}</b></span>
                  <small>{t("stash.bagHave", { n: bagHave })}</small>
                </span>
                <span className={s.btns}>
                  <button type="button" className={s.btn} disabled={lim.put === 0} title={lim.putWhy === "full" ? t("stash.noRoom") : lim.putWhy === "empty" ? t("stash.nothingPut") : undefined} onClick={() => put(code, Math.min(n, lim.put))}>
                    {t("stash.put", { n: Math.min(n, Math.max(1, lim.put)) })}
                  </button>
                  <button type="button" className={`${s.btn} ${s.btnTake} ${lim.takeWhy === "lvl" ? s.locked : ""}`} disabled={lim.take === 0} aria-disabled={lim.take === 0} title={lim.takeWhy === "lvl" ? t("stash.lvlLock") : lim.takeWhy === "full" ? t("stash.bagFull") : undefined} onClick={() => take(code, Math.min(n, lim.take))}>
                    {lim.takeWhy === "lvl" ? "🔒 " : ""}{t("stash.take", { n: Math.min(n, Math.max(1, lim.take || inN)) })}
                  </button>
                </span>
              </li>
            );
          }
          const sHave = world.store[code] ?? 0;
          const lim = storeLimits({ free, storeHave: sHave, inside: inN, storeFree });
          return (
            <li key={code} className={s.item}>
              <span className={s.name}>
                <span>{emoji[code]} {t(`res.${code}`)} <b>×{inN}</b></span>
                <small>{t("stash.storeHave", { n: sHave })}</small>
              </span>
              <span className={s.btns}>
                <button type="button" className={s.btn} disabled={lim.load === 0} onClick={() => api.use(SITE_STORAGE, "c+", code, Math.min(n, lim.load))}>
                  {t("stash.load", { n: Math.min(n, Math.max(1, lim.load)) })}
                </button>
                <button type="button" className={`${s.btn} ${s.btnTake}`} disabled={lim.unload === 0} onClick={() => api.use(SITE_STORAGE, "c-", code, Math.min(n, lim.unload))}>
                  {t("stash.unload", { n: Math.min(n, Math.max(1, lim.unload || inN)) })}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {locked && mode === "bag" ? <p className={s.lock} role="note">🔒 {t("stash.lvlLock")}</p> : null}
      <div className={s.bulk}>
        {mode === "bag" ? (
          <>
            <button type="button" className={s.btn} disabled={putAllN === 0} onClick={putAll}>{t("stash.putAll")} ({putAllN})</button>
            <button type="button" className={`${s.btn} ${s.btnTake} ${locked ? s.locked : ""}`} disabled={takeAllN === 0} onClick={takeAll} title={locked ? t("stash.lvlLock") : undefined}>
              {locked ? "🔒 " : ""}{t("stash.takeAll")} ({takeAllN})
            </button>
          </>
        ) : (
          <>
            <button type="button" className={s.btn} disabled={loadAllN === 0} onClick={loadAll}>{t("stash.loadAll")} ({loadAllN})</button>
            <button type="button" className={`${s.btn} ${s.btnTake}`} disabled={unloadAllN === 0} onClick={() => api.use(SITE_STORAGE, "c-")}>{t("stash.unloadAll")} ({unloadAllN})</button>
          </>
        )}
      </div>
      {cartKind && !embedded ? <CartUpgradeBox world={world} site={world.forgeSite()} onUse={api.use} emoji={emoji} /> : null}
    </div>
  );
  if (embedded) return body;
  return (
    <div className={ps.panel} role="dialog" aria-label={t(cartKind ? "cart.title" : "chest.title")} onPointerDown={(e) => e.stopPropagation()}>
      <div className={ps.head}>
        {cartKind ? null : <Preview kind="chest" className={s.headIcon} />}
        <b>{t(cartKind ? "cart.title" : "chest.title")}</b>
        <button type="button" className={ps.close} onClick={onClose} aria-label={t("close")}>
          <X size={16} />
        </button>
      </div>
      {body}
    </div>
  );
}

/** Обёртка для KingdomGame: мир берётся функцией (без чтения ref во время рендера родителя). */
export function KingdomStashHost({ getWorld, ...rest }: Omit<Props, "world"> & { getWorld: () => KingdomWorld | null }) {
  const world = getWorld();
  return world ? <KingdomStash world={world} {...rest} /> : null;
}
