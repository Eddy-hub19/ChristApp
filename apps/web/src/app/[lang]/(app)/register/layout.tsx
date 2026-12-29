import { sectionMetadata } from "@/lib/share/metadata";

export const generateMetadata = sectionMetadata("register", "/register");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
