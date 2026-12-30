import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Sheet from "@/components/Cinema/Sheet";
import { mediaUrl, type ChannelCard, type SliderSize } from "@/lib/channels/api";
import { useChannelAudio } from "@/lib/channels/hooks";
import s from "./Channels.module.scss";

/** Карусель канала: свайп на телефоне (scroll-snap), стрелки на ПК. */
export default function Slider({
  cards,
  channelTitle,
  size,
  auto,
  onOpenPost,
}: {
  cards: ChannelCard[];
  channelTitle: string;
  size: SliderSize;
  auto: boolean;
  onOpenPost: (postId: string) => void;
}) {
  const t = useTranslations("channels");
  const audio = useChannelAudio();
  const track = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<ChannelCard | null>(null);
  const scroll = (direction: 1 | -1) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.8, behavior: "smooth" });

  // пока человек трогает слайдер или читает карточку, сам он не листается
  const held = useRef(false);
  useEffect(() => {
    if (!auto || cards.length < 2 || open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      const node = track.current;
      if (!node || held.current || document.hidden) return;
      const next = [...node.children].find((el) => (el as HTMLElement).offsetLeft > node.scrollLeft + 8) as HTMLElement | undefined;
      const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 8;
      node.scrollTo({ left: atEnd || !next ? 0 : next.offsetLeft, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(timer);
  }, [auto, cards.length, open]);
  const hold = (value: boolean) => () => {
    held.current = value;
  };

  if (!cards.length) return null;
  return (
    <div className={s.slider} data-size={size} onPointerEnter={hold(true)} onPointerLeave={hold(false)} onTouchStart={hold(true)} onTouchEnd={hold(false)}>
      <div className={s.sliderTrack} ref={track}>
        {cards.map((card, index) => {
          const id = card.audioAssetId ?? "";
          const playing = audio.isPlaying(id);
          return (
            <article key={card.id ?? index} className={s.slide} data-wide={card.wide || undefined}>
              <button type="button" className={s.slideBody} onClick={() => (card.postId ? onOpenPost(card.postId) : setOpen(card))}>
                {card.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(card.imageUrl)} alt="" loading="lazy" />
                ) : null}
                <span className={s.slideText}>
                  {card.title ? <strong>{card.title}</strong> : null}
                  {card.description ? <small>{card.description}</small> : null}
                </span>
              </button>
              {card.audioUrl ? (
                <button
                  type="button"
                  className={s.slidePlay}
                  aria-label={playing ? t("pause") : t("play")}
                  onClick={() => audio.toggle({ id, audioUrl: mediaUrl(card.audioUrl)!, title: card.audioTitle || card.title || channelTitle, artist: channelTitle, cover: mediaUrl(card.imageUrl) })}
                >
                  {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
      {cards.length > 1 ? (
        <>
          <button type="button" className={`${s.arrow} ${s.arrowLeft}`} onClick={() => scroll(-1)} aria-label={t("previous")}>
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button type="button" className={`${s.arrow} ${s.arrowRight}`} onClick={() => scroll(1)} aria-label={t("next")}>
            <ChevronRight size={20} aria-hidden />
          </button>
        </>
      ) : null}
      {open ? (
        <Sheet open title={open.title || channelTitle} onClose={() => setOpen(null)}>
          <div className={s.form}>
            {open.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(open.imageUrl)} alt="" className={s.cardImage} />
            ) : null}
            {open.description ? <p>{open.description}</p> : null}
            {open.text ? <p className={s.postText}>{open.text}</p> : null}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
