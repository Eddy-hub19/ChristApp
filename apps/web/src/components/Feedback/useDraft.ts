import { useEffect, useState } from "react";
import { CATEGORIES, type Category, type FeedbackFile, type Section } from "@/lib/feedback";

export type Draft = {
  /** Один черновик - один отзыв: повторная отправка не задваивается. */
  clientId: string;
  rating: number | null;
  section: Section | "";
  items: Record<Category, string[]>;
  files: FeedbackFile[];
};

const emptyDraft = (): Draft => ({
  clientId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`,
  rating: null,
  section: "",
  items: Object.fromEntries(CATEGORIES.map((c) => [c, [""]])) as Draft["items"],
  files: [],
});

/** Незавершённый отзыв живёт на устройстве, отдельно для каждого аккаунта. */
export function useDraft(account: string) {
  const key = `christapp:feedback:draft:${account}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) ?? "null") as Draft | null;
      if (saved?.clientId) return { ...emptyDraft(), ...saved, items: { ...emptyDraft().items, ...saved.items } };
    } catch {
      /* битый черновик или приватный режим */
    }
    return emptyDraft();
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      /* не сохраняется - не критично */
    }
  }, [key, draft]);

  return { draft, setDraft, reset: () => setDraft(emptyDraft()) };
}
