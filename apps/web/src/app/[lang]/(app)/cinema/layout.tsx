import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("cinema", "/cinema");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
