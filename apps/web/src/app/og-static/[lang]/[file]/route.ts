import { resolveCard, toShareLang } from "@/lib/share/cards";
import { STATIC_CARDS } from "@/lib/share/registry";
import { renderCard } from "@/lib/share/render";

/** Карточки постоянных страниц рисуются один раз при сборке и отдаются как статические файлы. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ["ua", "ru", "en"].flatMap((lang) => Object.keys(STATIC_CARDS).map((kind) => ({ lang, file: `${kind}.jpg` })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string; file: string }> }) {
  const { lang, file } = await params;
  const card = await resolveCard(toShareLang(lang), { kind: file.replace(/\.jpg$/, "") });
  if (!card) return new Response("Not found", { status: 404 });
  const { jpeg } = await renderCard(card);
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
