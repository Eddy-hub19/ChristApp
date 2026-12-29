import { cardVersion, resolveCard, toShareLang } from "@/lib/share/cards";
import { cachedImage, RenderBusyError } from "@/lib/share/imageCache";
import { isDynamicKind } from "@/lib/share/registry";
import { renderCard } from "@/lib/share/render";

type Context = { params: Promise<{ lang: string; kind: string; file: string }> };

/** Картинка конкретного контента: стих, глава, личность, фильм. Ключ кеша считает сервер, параметр `v` на него не влияет. */
export async function GET(request: Request, { params }: Context) {
  const { lang, kind, file } = await params;
  const key = file.endsWith(".jpg") ? file.slice(0, -4) : "";
  const card = toShareLang(lang) === lang && isDynamicKind(kind) && key ? await resolveCard(toShareLang(lang), { kind, key }) : null;
  if (!card) return new Response("Not found", { status: 404 });
  const version = cardVersion(card);
  try {
    const jpeg = await cachedImage(version, () => renderCard(card));
    const current = new URL(request.url).searchParams.get("v") === version;
    return new Response(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(jpeg.length),
        "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof RenderBusyError) return new Response("Busy", { status: 503, headers: { "Retry-After": "5" } });
    throw error;
  }
}
