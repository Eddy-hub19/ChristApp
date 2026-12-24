import { notFound } from "next/navigation";
import BethlehemConcept from "@/components/Bethlehem/BethlehemConcept";

/** Временная страница концепта (только при NEXT_PUBLIC_KINGDOM_BENCH=1). */
export default function Page() {
  if (process.env.NEXT_PUBLIC_KINGDOM_BENCH !== "1") notFound();
  return <BethlehemConcept />;
}
