import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";
import KingdomRoute from "./KingdomRoute";

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ room?: string }> };

/**
 * Приглашение в королевство: название и участники видны только вошедшим, поэтому карточка общая.
 * Код есть только в og:url (это сама открытая ссылка): в тексты и адрес картинки он не попадает.
 */
export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ lang }, { room }] = await Promise.all([params, searchParams]);
  const code = room?.trim().toUpperCase();
  return code && /^[A-Z2-9]{6}$/.test(code)
    ? shareMetadata(lang, { kind: "kingdom-invite" }, `/games/kingdom?room=${code}`)
    : shareMetadata(lang, { kind: "kingdom" }, "/games/kingdom");
}

export default function KingdomPage() {
  return <KingdomRoute />;
}
