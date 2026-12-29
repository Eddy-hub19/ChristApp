import { getHttpApiBase } from "@/lib/apiBase";
import { apiFetch } from "@/lib/apiFetch";
import { getAuthToken } from "@/lib/auth";

/** Жалоба на сообщение общего чата: уходит модераторам. */
export async function reportMessage(messageId: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${getHttpApiBase()}/messages/${encodeURIComponent(messageId)}/report`, { method: "POST", headers: { Authorization: `Bearer ${getAuthToken()}` } });
    return res.ok;
  } catch {
    return false;
  }
}
