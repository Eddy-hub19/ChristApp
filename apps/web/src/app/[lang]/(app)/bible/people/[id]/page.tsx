import { notFound } from "next/navigation";
import PersonPage from "@/components/BiblePeople/PersonPage";
import { PEOPLE, personById } from "@/content/biblePeople/catalog";

export function generateStaticParams() {
  return PEOPLE.map((p) => ({ id: p.id }));
}

export default async function BiblePersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!personById(id)) notFound();
  return <PersonPage key={id} id={id} />;
}
