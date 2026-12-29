import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; token: string }> }): Promise<Metadata> {
  const { lang, token } = await params;
  // Токен есть только в og:url (это сама открытая ссылка): в тексты и адрес картинки он не попадает.
  const path = /^[A-Za-z0-9_-]+$/.test(token) ? `/cinema/join/${token}` : "/cinema";
  return shareMetadata(lang, { kind: "cinema-invite" }, path);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
