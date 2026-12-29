import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PersonPage from "@/components/BiblePeople/PersonPage";
import { PEOPLE, personById } from "@/content/biblePeople/catalog";
import { sharePaths } from "@/lib/share/links";
import { shareMetadata } from "@/lib/share/metadata";

export function generateStaticParams() {
  return PEOPLE.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ score?: string }>;
}): Promise<Metadata> {
  const [{ lang, id }, { score }] = await Promise.all([params, searchParams]);
  return score && /^\d{1,2}$/.test(score)
    ? shareMetadata(lang, { kind: "person-result", key: `${id}-${score}` }, sharePaths.personResult(id, Number(score)))
    : shareMetadata(lang, { kind: "person", key: id }, sharePaths.person(id));
}

export default async function BiblePersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!personById(id)) notFound();
  return <PersonPage key={id} id={id} />;
}
