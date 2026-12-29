import type { Metadata } from "next";
import { BIBLE_BOOKS } from "@/lib/bibleBooks";
import { bibleShareTarget } from "@/lib/share/bibleTarget";
import { shareMetadata } from "@/lib/share/metadata";

/** Старый адрес `/bible/<номер>/<глава>`: книга по номеру 1-66. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string; book: string; chapter: string }> }): Promise<Metadata> {
  const { lang, book, chapter } = await params;
  const id = BIBLE_BOOKS.find((b) => String(b.num) === book)?.id ?? book;
  return shareMetadata(lang, bibleShareTarget(id, { chapter }, lang).ref, `/bible/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`);
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
