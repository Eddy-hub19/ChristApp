import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import KingdomRoute from "./KingdomRoute";

type PageProps = { params: Promise<{ lang: string }> };

/** Превью ссылки-приглашения в мессенджерах: название и описание (картинка - общая картинка «Отары»). */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  const t = await getTranslations({ locale: lang, namespace: "kingdom.og" });
  const title = t("title");
  const description = t("description");
  const image = { url: "/og/flock.png", width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "ChristApp", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default function KingdomPage() {
  return <KingdomRoute />;
}
