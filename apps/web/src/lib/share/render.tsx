import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Card } from "./cards";

// Маленький VPS: один поток libvips и без его кеша операций - картинки у нас и так кешируются на диске.
sharp.concurrency(1);
sharp.cache(false);

const MAX_POSTER_BYTES = 3 * 1024 * 1024;
const W = 1200;
const H = 630;
const OG_DIR = () => path.join(process.cwd(), "public", "og");
/** Высота баннера `band` при ширине карточки (исходники 3:1 и шире). */
const BAND_H = 400;

const files = new Map<string, Promise<Buffer>>();
function asset(file: string) {
  let p = files.get(file);
  if (!p) {
    p = readFile(path.join(OG_DIR(), file));
    p.catch(() => files.delete(file));
    files.set(file, p);
  }
  return p;
}

const dataUrl = (buf: Buffer, mime: string) => `data:${mime};base64,${buf.toString("base64")}`;
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };
const local = async (file: string) => dataUrl(await asset(file), MIME[path.extname(file)]);

async function remote(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    if (Number(res.headers.get("content-length") ?? 0) > MAX_POSTER_BYTES) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return body.length <= MAX_POSTER_BYTES ? dataUrl(body, type) : null;
  } catch {
    return null;
  }
}

const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${a})`;

const headingSize = (s: string) => (s.length <= 18 ? 80 : s.length <= 32 ? 64 : s.length <= 52 ? 52 : 44);
const quoteSize = (s: string) => (s.length <= 90 ? 52 : s.length <= 170 ? 44 : s.length <= 250 ? 37 : 33);

/** Рисует карточку 1200×630. Постер с внешнего сайта не загрузился - карточка выйдет без него (`complete: false`). */
export async function renderCard(card: Card): Promise<{ jpeg: Buffer; complete: boolean }> {
  const [localArt, logo, regular, bold, serif] = await Promise.all([
    local(`art/${card.art}.jpg`),
    local("art/logo.png"),
    asset("fonts/NotoSans-Regular.ttf"),
    asset("fonts/NotoSans-Bold.ttf"),
    asset("fonts/NotoSerif-Regular.ttf"),
  ]);
  const cover = card.artUrl ? await remote(card.artUrl) : null;
  const art = cover ?? localArt;
  let side: string | null = null;
  if (card.side) side = "url" in card.side ? await remote(card.side.url) : await local(card.side.file).catch(() => null);
  const complete = (!card.artUrl || cover !== null) && (!card.side || side !== null || "file" in card.side);

  const poster = card.side?.shape === "poster";
  const textWidth = card.quote ? 1040 : side ? (poster ? 690 : 660) : 900;
  const band = card.layout === "band";

  const image = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", backgroundColor: card.bg, color: "#ffffff", fontFamily: "Sans" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={art} width={W} height={band ? BAND_H : H} style={{ position: "absolute", left: 0, bottom: 0, objectFit: "cover" }} />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: W,
            height: H,
            display: "flex",
            backgroundImage: card.quote
              ? `linear-gradient(to bottom, ${rgba(card.bg, 0.86)}, ${rgba(card.bg, 0.72)})`
              : band
                ? `linear-gradient(to bottom, ${card.bg} 36%, ${rgba(card.bg, 0.55)} 58%, ${rgba(card.bg, 0)} 82%)`
                : card.layout === "top"
                  ? `linear-gradient(to bottom, ${rgba(card.bg, 0.95)} 18%, ${rgba(card.bg, 0.78)} 36%, ${rgba(card.bg, 0)} 62%)`
                  : `linear-gradient(to right, ${rgba(card.bg, 0.95)} 25%, ${rgba(card.bg, 0.7)} 58%, ${rgba(card.bg, 0.12)})`,
          }}
        />
        <div style={{ position: "absolute", left: 64, top: 52, width: textWidth, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 28, fontWeight: 700, color: card.accent, letterSpacing: 1 }}>
            <div style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: card.accent, marginRight: 16 }} />
            {card.kicker.toUpperCase()}
          </div>
          {card.quote ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
              <div style={{ display: "flex", fontFamily: "Serif", fontSize: quoteSize(card.quote), lineHeight: 1.36, textShadow: "0 2px 14px rgba(0,0,0,0.6)" }}>
                {`«${card.quote}»`}
              </div>
              <div style={{ display: "flex", marginTop: 24, fontSize: 40, fontWeight: 700, color: card.accent }}>{card.heading}</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
              <div style={{ display: "flex", fontSize: headingSize(card.heading), fontWeight: 700, lineHeight: 1.15, textShadow: "0 3px 16px rgba(0,0,0,0.55)" }}>
                {card.heading}
              </div>
              {card.sub ? (
                <div style={{ display: "flex", marginTop: 18, fontSize: 31, lineHeight: 1.4, color: "#e6ecf5", textShadow: "0 2px 12px rgba(0,0,0,0.75)" }}>
                  {card.sub.length > 130 ? `${card.sub.slice(0, card.sub.lastIndexOf(" ", 126))}…` : card.sub}
                </div>
              ) : null}
            </div>
          )}
        </div>
        {side ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img
            src={side}
            width={poster ? 350 : 380}
            height={poster ? 525 : 380}
            style={{ position: "absolute", right: 56, top: poster ? 52 : 70, borderRadius: poster ? 24 : 190, border: `6px solid ${card.accent}`, objectFit: "cover" }}
          />
        ) : null}
        <div style={{ position: "absolute", ...(card.logoRight ? { right: 48 } : { left: 48 }), bottom: 32, display: "flex", alignItems: "center", padding: "10px 24px 10px 12px", borderRadius: 44, backgroundColor: "rgba(8,14,26,0.82)", border: "2px solid rgba(255,255,255,0.18)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={logo} width={52} height={52} style={{ borderRadius: 14 }} />
          <div style={{ display: "flex", marginLeft: 14, fontSize: 30, fontWeight: 700 }}>Christ App</div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Sans", data: regular, weight: 400, style: "normal" },
        { name: "Sans", data: bold, weight: 700, style: "normal" },
        { name: "Serif", data: serif, weight: 400, style: "normal" },
      ],
    },
  );
  // next/og отдаёт только PNG около мегабайта; WhatsApp крупные картинки пропускает, поэтому жмём в JPEG.
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return { jpeg, complete };
}
