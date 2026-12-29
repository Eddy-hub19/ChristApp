import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("bethlehem", "/bethlehem");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
