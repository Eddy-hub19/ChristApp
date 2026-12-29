import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("music", "/music");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
