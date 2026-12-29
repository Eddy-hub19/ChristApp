import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("movies", "/movie");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
