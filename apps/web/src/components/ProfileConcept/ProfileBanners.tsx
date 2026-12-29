"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import s from "./ProfileConcept.module.scss";

/** Баннеры-картинки внизу профиля: листаются пальцем, точки показывают и переключают. */
export default function ProfileBanners() {
  const t = useTranslations("profileStats");
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(1);
  const slides = [
    { href: "/games/kingdom", src: "/promo/banner-night.webp", label: t("bannerKingdom") },
    { href: "/games/flock", src: "/kingdom-concept/profile-flock.webp", label: t("flock") },
    { href: "/cinema", src: "/promo/christmas/cinema.webp", label: t("bannerCinema") },
  ];
  // открываемся на среднем слайде, как в макете
  const place = (el: HTMLDivElement | null) => {
    if (!el || trackRef.current === el) return;
    trackRef.current = el;
    el.scrollLeft = el.clientWidth;
  };
  const go = (i: number) => trackRef.current?.scrollTo({ left: i * trackRef.current.clientWidth, behavior: "smooth" });
  return (
    <section aria-label={t("banners")}>
      <div ref={place} className={s.track} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map((slide) => (
          <Link key={slide.href} href={slide.href} className={s.slide}>
            <Image src={slide.src} alt={slide.label} fill sizes="(max-width: 780px) 100vw, 780px" />
          </Link>
        ))}
      </div>
      <div className={s.dots}>
        {slides.map((slide, i) => (
          <button key={slide.href} type="button" aria-label={t("slide", { n: i + 1 })} aria-current={i === index} onClick={() => go(i)} />
        ))}
      </div>
    </section>
  );
}
