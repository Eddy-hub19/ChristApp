import { cardImagePath, cardVersion, resolveCard, toShareLang } from "@/lib/share/cards";
import { cachedImage, RenderBusyError } from "@/lib/share/imageCache";
import { isDynamicKind } from "@/lib/share/registry";
import { renderCard } from "@/lib/share/render";

/** Картинку краулер запрашивает отдельно от страницы, поэтому источник можно ждать дольше, чем в metadata. */
const IMAGE_BUDGET_MS = 8000;

type Context = { params: Promise<{ lang: string; kind: string; file: string }> };

/** Картинка конкретного контента: стих, глава, личность, фильм. Ключ кеша считает сервер, параметр `v` на него не влияет. */
export async function GET(request: Request, { params }: Context) {
  const { lang, kind, file } = await params;
  const key = file.endsWith(".jpg") ? file.slice(0, -4) : "";
  const card = toShareLang(lang) === lang && isDynamicKind(kind) && key ? await resolveCard(toShareLang(lang), { kind, key }, IMAGE_BUDGET_MS) : null;
  if (!card) return new Response("Not found", { status: 404 });
  // Текст не получен - своей картинки нет; иная запись того же адреса - ведём на каноническую, чтобы не рисовать дубли.
  if (card.imageOf || card.ref.key !== key) {
    return new Response(null, { status: card.imageOf ? 302 : 308, headers: { Location: cardImagePath(card), "Cache-Control": card.imageOf ? "no-store" : "public, max-age=3600" } });
  }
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
