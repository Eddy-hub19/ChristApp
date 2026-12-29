import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";

/** Токен сброса пароля в превью не попадает, страница не индексируется. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  return { ...(await shareMetadata((await params).lang, { kind: "home" }, "/")), robots: { index: false, follow: false } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
