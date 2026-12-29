import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; userId: string }> }): Promise<Metadata> {
  const { lang, userId } = await params;
  return shareMetadata(lang, { kind: "profile" }, `/profile/${encodeURIComponent(userId)}`);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
