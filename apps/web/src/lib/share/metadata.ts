import type { Metadata } from "next";
import { siteOrigin } from "@/lib/siteOrigin";
import { cardImagePath, fallbackKind, resolveCard, toShareLang } from "./cards";
import { shareUrl } from "./links";
import type { ShareRef } from "./registry";

/**
 * Metadata страницы, которой можно поделиться: title, description, Open Graph и Twitter Card из одной карточки.
 * `path` - путь без локали вместе с нужными параметрами (см. `sharePaths`).
 */
export async function shareMetadata(lang: string, ref: ShareRef, path: string): Promise<Metadata> {
  const locale = toShareLang(lang);
  const card = (await resolveCard(locale, ref)) ?? (await resolveCard(locale, { kind: fallbackKind(ref.kind) }))!;
  const image = { url: cardImagePath(card), width: 1200, height: 630, alt: card.title, type: "image/jpeg" };
  const { title, description } = card;
  return {
    metadataBase: new URL(siteOrigin()),
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "Christ App",
      locale: locale === "ru" ? "ru_RU" : locale === "en" ? "en_US" : "uk_UA",
      url: shareUrl(siteOrigin(), lang, path),
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    ...(card.private ? { robots: { index: false, follow: false } } : {}),
  };
}

type Params = { params: Promise<{ lang: string }> };

/** Для страниц с постоянной карточкой: `export const generateMetadata = sectionMetadata("music", "/music")`. */
export function sectionMetadata(kind: Extract<ShareRef, { key?: undefined }>["kind"], path: string) {
  return async ({ params }: Params): Promise<Metadata> => shareMetadata((await params).lang, { kind }, path);
}
