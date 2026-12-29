import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("profile", "/profile");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
