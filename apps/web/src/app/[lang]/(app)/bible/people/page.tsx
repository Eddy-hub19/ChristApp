import { sectionMetadata } from "@/lib/share/metadata";
import PeopleHome from "@/components/BiblePeople/PeopleHome";

export const generateMetadata = sectionMetadata("bible-people", "/bible/people");

export default function BiblePeoplePage() {
  return <PeopleHome />;
}
