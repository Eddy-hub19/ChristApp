import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; roomId: string }> }): Promise<Metadata> {
  const { lang, roomId } = await params;
  return shareMetadata(lang, { kind: "cinema-room" }, `/cinema/${encodeURIComponent(roomId)}`);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
