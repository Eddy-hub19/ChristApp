import type { Metadata } from "next";
import BibleReader from "@/components/BibleReader/BibleReader";
import { shareMetadata } from "@/lib/share/metadata";

const TAB_CARDS = { study: "bible-study", memorize: "bible-memorize", random: "bible-random", games: "bible-games" } as const;

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ lang }, { tab }] = await Promise.all([params, searchParams]);
  const kind = tab && Object.hasOwn(TAB_CARDS, tab) ? TAB_CARDS[tab as keyof typeof TAB_CARDS] : null;
  return kind ? shareMetadata(lang, { kind }, `/bible?tab=${tab}`) : shareMetadata(lang, { kind: "bible" }, "/bible");
}

/** Читалка сама займає висоту `main` (flex) — інакше блок із віршами не скролиться, а кнопки глав виходять за екран. */
export default function BiblePage() {
  return <BibleReader />;
}
