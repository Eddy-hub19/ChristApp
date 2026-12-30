import type { ComponentType } from "react";
import Image from "next/image";
import { BookOpen, Castle, Clapperboard, Crown, Film, Gamepad2, Hammer, Hash, Heart, MessageCircle, Music, Play, Search, Sparkles, Users, Wheat, type LucideIcon } from "lucide-react";
import LivingSheep from "./LivingSheep";
import type { Particles } from "./Atmosphere";
import type { OnboardingScreen } from "../OnboardingVisualProps";
import s from "./scenes.module.scss";

export type Scene = {
  particles: Particles;
  /** Полноэкранный фон; у остальных сцен небо рисуется градиентами. */
  backdrop?: { wide: string; tall?: string; position?: string };
  Art: ComponentType;
};

/** Стеклянный значок, парящий над иллюстрацией (без текста: все подписи принадлежат контроллеру). */
function Badge({ icon: Icon, slot }: { icon: LucideIcon; slot: 1 | 2 | 3 }) {
  return (
    <span className={`${s.badge} ${s[`slot${slot}`]}`}>
      <Icon strokeWidth={2.2} aria-hidden />
    </span>
  );
}

function Picture({ src, className = "", position, priority }: { src: string; className?: string; position?: string; priority?: boolean }) {
  return (
    <span className={`${s.frame} ${className}`}>
      <Image src={src} alt="" fill sizes="(min-width: 900px) 640px, 100vw" priority={priority} style={{ objectFit: "cover", objectPosition: position }} />
    </span>
  );
}

function Welcome() {
  return (
    <div className={s.comp}>
      <span className={s.halo} />
      <LivingSheep className={s.heroSheep} accessory="scarf" />
      <Badge slot={1} icon={BookOpen} />
      <Badge slot={2} icon={MessageCircle} />
      <Badge slot={3} icon={Gamepad2} />
    </div>
  );
}

function Word() {
  return (
    <div className={s.comp}>
      <Picture src="/og/art/bible.jpg" className={s.hero} position="88% center" />
      <Picture src="/og/art/memorize.jpg" className={s.cardLeft} position="85% center" />
      <Badge slot={1} icon={Search} />
      <Badge slot={2} icon={Users} />
      <Badge slot={3} icon={Sparkles} />
    </div>
  );
}

function Chat() {
  const bubbles = [
    { icon: MessageCircle, lines: [128, 82] },
    { icon: Heart, lines: [104] },
    { icon: Hash, lines: [146, 64] },
  ];
  return (
    <div className={s.comp}>
      <Picture src="/promo/banner-night.webp" className={s.hero} position="6% center" />
      <div className={s.thread} aria-hidden="true">
        {bubbles.map(({ icon: Icon, lines }, i) => (
          <p key={i} className={s.bubble} data-mine={i === 1 || undefined}>
            <span className={s.avatar}>
              <Icon size={15} strokeWidth={2.4} />
            </span>
            <span className={s.lines}>
              {lines.map((width) => (
                <i key={width} style={{ width }} />
              ))}
            </span>
          </p>
        ))}
        <span className={s.typing}>
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  );
}

/** Стадии королевства: деревня -> ферма -> замок. */
function Kingdom() {
  const stages = [
    { id: "early", icon: Hammer },
    { id: "middle", icon: Wheat },
    { id: "advanced", icon: Castle },
  ];
  return (
    <div className={`${s.comp} ${s.kingdom}`}>
      <LivingSheep className={s.royalSheep} accessory="crown" action="hop" />
      <ol className={s.stages}>
        {stages.map(({ id, icon: Icon }) => (
          <li key={id}>
            <Picture src={`/kingdom-lobby/kingdom-${id}.webp`} />
            <Icon size={18} strokeWidth={2.3} aria-hidden />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Flock() {
  const tiles = [
    { src: "/flock/invite-sheep.png", position: "center", icon: Gamepad2 },
    { src: "/flock/kingdom-card.webp", position: "center", icon: Crown },
    { src: "/og/art/games.jpg", position: "35% center", icon: Users },
  ];
  return (
    <div className={s.comp}>
      <Picture src="/flock/snow-banner.webp" className={s.hero} position="82% center" />
      <ul className={s.tiles}>
        {tiles.map(({ icon: Icon, ...tile }) => (
          <li key={tile.src}>
            <Picture src={tile.src} position={tile.position} />
            <Icon size={18} strokeWidth={2.3} aria-hidden />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fun() {
  return (
    <div className={s.comp}>
      <span className={s.beam} />
      <Picture src="/og/art/cinema.jpg" className={s.hero} position="76% center" />
      <Picture src="/og/art/music.jpg" className={s.cardRight} position="78% center" />
      <span className={s.play}>
        <Play size={28} fill="currentColor" aria-hidden />
      </span>
      <span className={s.equalizer} aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ animationDelay: `${-((i * 7) % 11) / 8}s` }} />
        ))}
      </span>
      <LivingSheep className={s.listener} accessory="headphones" />
      <Badge slot={1} icon={Clapperboard} />
      <Badge slot={2} icon={Film} />
      <Badge slot={3} icon={Music} />
    </div>
  );
}

function Finish() {
  return (
    <div className={s.comp}>
      <span className={s.rays} />
      <span className={s.halo} />
      <LivingSheep className={s.heroSheep} accessory="crown" action="hop" />
      <Badge slot={1} icon={Heart} />
      <Badge slot={2} icon={Sparkles} />
      <Badge slot={3} icon={Crown} />
    </div>
  );
}

export const SCENES: Record<OnboardingScreen, Scene> = {
  welcome: { particles: "snow", backdrop: { wide: "/design-bg/scene-cabin.webp", tall: "/design-bg/scene-cabin-portrait.webp" }, Art: Welcome },
  word: { particles: "dust", Art: Word },
  chat: { particles: "bubbles", Art: Chat },
  kingdom: { particles: "petals", backdrop: { wide: "/kingdom-lobby/lobby-banner.webp", position: "center 70%" }, Art: Kingdom },
  flock: { particles: "snow", Art: Flock },
  fun: { particles: "fireflies", Art: Fun },
  finish: { particles: "sparks", backdrop: { wide: "/design-bg/scene-moonlake.webp", tall: "/design-bg/scene-moonlake-portrait.webp" }, Art: Finish },
};
