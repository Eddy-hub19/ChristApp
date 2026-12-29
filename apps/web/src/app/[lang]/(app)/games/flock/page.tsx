import type { Metadata } from "next";
import { shareMetadata } from "@/lib/share/metadata";
import FlockRoute from "./FlockRoute";

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ arena?: string }> };

/** Сторінка публічна (авторизація - на клієнті), тож краулер бачить ці теги без входу. */
export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ lang }, { arena }] = await Promise.all([params, searchParams]);
  return arena && /^[1-9]\d{0,8}$/.test(arena)
    ? shareMetadata(lang, { kind: "flock-arena", key: arena }, `/games/flock?arena=${arena}`)
    : shareMetadata(lang, { kind: "flock" }, "/games/flock");
}

export default function FlockPage() {
  return <FlockRoute />;
}
