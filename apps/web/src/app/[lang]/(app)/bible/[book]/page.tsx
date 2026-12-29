import type { Metadata } from "next";
import { isAllowedTranslation } from "@/lib/bibleTranslations";
import { bibleShareTarget } from "@/lib/share/bibleTarget";
import { shareMetadata } from "@/lib/share/metadata";
import styles from "./page.module.scss";
import BibleReader from "@/components/BibleReader/BibleReader";

type Props = {
  params: Promise<{ book: string }>;
  searchParams?: Promise<{ chapter?: string; verse?: string; tr?: string }>;
};

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ lang: string; book: string }>;
  searchParams: Promise<{ chapter?: string; verse?: string; share?: string; tr?: string }>;
}): Promise<Metadata> {
  const [{ lang, book }, query] = await Promise.all([params, searchParams]);
  const { ref, path } = bibleShareTarget(book, query, lang);
  return shareMetadata(lang, ref, path);
}

export default async function BookPage({ params, searchParams }: Props) {
  const { book } = await params;
  const sp = searchParams ? await searchParams : {};
  const chapterId = sp.chapter ? parseInt(sp.chapter) : undefined;
  const verseId = sp.verse ? parseInt(sp.verse) : undefined;

  return (
    <main className={`${styles.main} ${styles.readerHost} container`}>
      <BibleReader
        initialBookId={book}
        initialChapterId={chapterId}
        initialVerseId={verseId}
        initialTranslation={sp.tr && isAllowedTranslation(sp.tr) ? sp.tr : undefined}
      />
    </main>
  );
}
