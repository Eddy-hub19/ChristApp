import { notFound } from "next/navigation";
import KingdomMapStand from "@/components/KingdomGame/campaign/KingdomMapStand";

/** Стенд карты кампании для скриншотов: /kingdom-bench/map?cur=16&sel=17. Существует только при NEXT_PUBLIC_KINGDOM_BENCH=1. */
export default async function KingdomMapStandPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NEXT_PUBLIC_KINGDOM_BENCH !== "1") notFound();
  const q = await searchParams;
  return <KingdomMapStand cur={Number(q.cur ?? 1)} sel={q.sel ? Number(q.sel) : undefined} mode={q.mode === "coop" ? "coop" : "solo"} />;
}
