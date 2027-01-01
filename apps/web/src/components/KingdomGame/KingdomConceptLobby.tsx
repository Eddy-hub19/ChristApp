"use client";

/** ВРЕМЕННЫЙ набросок лобби по макету, только чтобы посмотреть. Подписи без перевода, картинки вырезаны из макета. */
import { useState, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Home, Plus, Settings, ShoppingBag, X } from "lucide-react";
import { EmeraldIcon } from "@/components/icons/game";
import RubyIcon from "@/components/RubyIcon/RubyIcon";
import { useRefreshWallet, useWallet } from "@/hooks/useWallet";
import KingdomShop from "./KingdomShop";
import SkinPreview, { isVipSkin } from "./kingdomSkins";
import styles from "./KingdomGame.module.scss";

interface Props {
  title: string;
  tagline: string;
  skins: number[];
  skin: number;
  onSkin: (id: number) => void;
  listTitle: string;
  count: string;
  cards: ReactNode;
  messages: ReactNode;
  createLabel: string;
  createDisabled: boolean;
  onCreate: () => void;
  settings: ReactNode;
  settingsOpen: boolean;
  onSettings: () => void;
  onGuide: () => void;
  onClose: () => void;
  /** Зимний сезон: нужен полноэкранному магазину, открытому отсюда. */
  winter: boolean;
}

export default function KingdomConceptLobby(p: Props) {
  const { data: wallet } = useWallet();
  const refreshWallet = useRefreshWallet();
  const [shop, setShop] = useState(false);
  const picks = p.skins.filter((id) => !isVipSkin(id) || id === p.skin);
  const step = (by: number) => picks.length && p.onSkin(picks[(picks.indexOf(p.skin) + by + picks.length) % picks.length]);

  return (
    <>
    <div className={styles.cRoot} data-kg-zoom>
      <header className={styles.cNav}>
        <b className={styles.cLogo}>{p.title}</b>
        <nav>
          <button type="button" className={styles.cNavOn}><Home size={18} /> Королевства</button>
          <button type="button" onClick={() => setShop(true)}><ShoppingBag size={18} /> Магазин</button>
        </nav>
        <span className={styles.cMoney}><RubyIcon size={16} /> {wallet?.rubies ?? 0}</span>
        <span className={styles.cMoney}><EmeraldIcon size={16} aria-hidden /> {wallet?.emeralds ?? 0}</span>
        <button type="button" className={styles.cRound} onClick={p.onSettings} aria-label="Настройки"><Settings size={20} /></button>
        <button type="button" className={styles.cRound} onClick={p.onClose} aria-label="Закрыть"><X size={20} /></button>
      </header>

      <div className={styles.cBody}>
        <aside className={styles.cSide}>
          <b>Твоя овечка</b>
          <div className={styles.cSheep}>
            <button type="button" className={styles.cRound} onClick={() => step(-1)} aria-label="Назад"><ChevronLeft size={18} /></button>
            <SkinPreview skinId={p.skin} size={150} />
            <button type="button" className={styles.cRound} onClick={() => step(1)} aria-label="Вперёд"><ChevronRight size={18} /></button>
          </div>
          <div className={styles.cSkins}>
            {picks.map((id) => (
              <button key={id} type="button" aria-pressed={id === p.skin} onClick={() => p.onSkin(id)}>
                <SkinPreview skinId={id} size={34} />
              </button>
            ))}
          </div>
          <button type="button" className={styles.cItem} onClick={p.onGuide}><BookOpen size={20} /> Обучение</button>
          <button type="button" className={styles.cItem} onClick={p.onSettings}><Settings size={20} /> Настройки</button>
        </aside>

        <main className={styles.cMain}>
          {p.settingsOpen ? p.settings : null}
          <div className={styles.cBanner}>
            <div>
              <h2>{p.title}</h2>
              <p>{p.tagline}</p>
            </div>
          </div>
          {p.messages}
          <div className={styles.listHead}><b>{p.listTitle}</b><span>{p.count}</span></div>
          <ul className={`${styles.klist} ${styles.cGrid}`}>
            {p.cards}
            <li>
              <button type="button" className={styles.cCreate} disabled={p.createDisabled} onClick={p.onCreate}>
                <span><Plus size={30} /></span>
                {p.createLabel}
              </button>
            </li>
          </ul>
        </main>
      </div>
    </div>
    {shop ? <KingdomShop full winter={p.winter} skin={p.skin} onClose={() => setShop(false)} onWallet={refreshWallet} onChanged={(sk) => { if (sk !== undefined) p.onSkin(sk); }} /> : null}
    </>
  );
}
