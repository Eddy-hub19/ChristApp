import { notFound } from "next/navigation";
import KingdomPerfHarness from "@/components/KingdomGame/KingdomPerfHarness";

/** Стенд замеров рендера Sheep Kingdom. Существует только при NEXT_PUBLIC_KINGDOM_BENCH=1 (в production-сборке игры его нет). */
export default function KingdomBenchPage() {
  if (process.env.NEXT_PUBLIC_KINGDOM_BENCH !== "1") notFound();
  return <KingdomPerfHarness />;
}
