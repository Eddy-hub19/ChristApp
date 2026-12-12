import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";

/** Личный (закрытый) пак стикеров: backend GET/POST /stickers/mine, DELETE /stickers/mine/:id. */
export type UserSticker = { id: string; url: string; width: number; height: number };
export type MyStickers = { stickers: UserSticker[]; max: number };

export class StickerApiError extends Error {
  constructor(readonly code: string | null) {
    super(code ?? "sticker request failed");
  }
}

const headers = () => ({ Authorization: `Bearer ${getAuthToken() ?? ""}` });

async function errorCode(res: Response): Promise<string | null> {
  const body = (await res.json().catch(() => ({}))) as { code?: unknown; message?: { code?: unknown } };
  return typeof body.code === "string" ? body.code : typeof body.message?.code === "string" ? body.message.code : null;
}

export async function fetchMyStickers(): Promise<MyStickers> {
  const res = await apiFetch(`${getHttpApiBase()}/stickers/mine`, { headers: headers() });
  if (!res.ok) throw new StickerApiError(await errorCode(res));
  const data = (await res.json()) as Partial<MyStickers>;
  return { stickers: Array.isArray(data.stickers) ? data.stickers : [], max: Number(data.max) || 80 };
}

export async function uploadMySticker(png: Blob): Promise<UserSticker> {
  const form = new FormData();
  form.append("file", png, "sticker.png");
  const res = await apiFetch(`${getHttpApiBase()}/stickers/mine`, { method: "POST", headers: headers(), body: form });
  if (!res.ok) throw new StickerApiError(await errorCode(res));
  return (await res.json()) as UserSticker;
}

export async function deleteMySticker(id: string): Promise<void> {
  const res = await apiFetch(`${getHttpApiBase()}/stickers/mine/${encodeURIComponent(id)}`, { method: "DELETE", headers: headers() });
  if (!res.ok) throw new StickerApiError(await errorCode(res));
}
