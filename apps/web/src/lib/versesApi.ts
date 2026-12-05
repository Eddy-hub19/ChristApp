import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { apiFetch } from "@/lib/apiFetch";
import { track } from "@/lib/analytics";

const API_URL = getHttpApiBase();

export async function saveVerse(
  book: string,
  chapter: number,
  verse: number,
  text: string,
  translation: string,
) {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const res = await apiFetch(`${API_URL}/verses/save`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      book,
      chapter,
      verse,
      text,
      translation,
    }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.message || "Failed to save verse");
  }

  track("verse_saved");
  return res.json();
}

export async function getSavedVerses() {
  const token = getAuthToken();

  if (!token) {
    return [];
  }

  try {
    const res = await apiFetch(`${API_URL}/verses/saved`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getSavedVersesByBook(book: string) {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const res = await apiFetch(
    `${API_URL}/verses/saved/book/${encodeURIComponent(book)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!res.ok) {
    throw new Error("Failed to fetch saved verses for this book");
  }

  return res.json();
}

export async function isVerseSaved(
  book: string,
  chapter: number,
  verse: number,
  translation: string,
) {
  const token = getAuthToken();

  if (!token) {
    return false;
  }

  try {
    const params = new URLSearchParams({
      book,
      chapter: chapter.toString(),
      verse: verse.toString(),
      translation,
    });

    const res = await apiFetch(`${API_URL}/verses/saved/check?${params}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      return false;
    }

    const result = await res.json();
    return result;
  } catch {
    return false;
  }
}

export async function deleteSavedVerse(verseId: string) {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const res = await apiFetch(`${API_URL}/verses/${verseId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error("Failed to delete saved verse");
  }

  return res.json();
}

export type VerseHighlightRow = {
  bookId: string;
  chapter: number;
  verse: number;
  color: string;
};

export type SavedVerseRow = {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  translation: string;
  note: string | null;
  savedAt: string;
};

export async function getVerseHighlights(): Promise<VerseHighlightRow[]> {
  const token = getAuthToken();
  if (!token) return [];
  const res = await apiFetch(`${API_URL}/verses/highlights`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load highlights");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** color = null снимает подсветку. */
export async function setVerseHighlights(
  bookId: string,
  chapter: number,
  verses: number[],
  color: string | null,
) {
  const token = getAuthToken();
  if (!token) throw new Error("Not authenticated");
  const res = await apiFetch(`${API_URL}/verses/highlights`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ bookId, chapter, verses, color }),
  });
  if (!res.ok) throw new Error("Failed to save highlight");
  return res.json();
}

export async function updateSavedVerseNote(verseId: string, note: string) {
  const token = getAuthToken();
  if (!token) throw new Error("Not authenticated");
  const res = await apiFetch(`${API_URL}/verses/${verseId}/note`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error("Failed to save note");
  return res.json();
}

export type ProfileNoteRow = { id: string; text: string; createdAt: string };

export type UserCollection = {
  verses: SavedVerseRow[];
  notes: ProfileNoteRow[];
};

/** Что человек добавил себе в профиль: сохранённые стихи и свободные заметки (видно всем). */
export async function getUserCollection(userId: string): Promise<UserCollection> {
  const token = getAuthToken();
  if (!token) return { verses: [], notes: [] };
  const res = await apiFetch(`${API_URL}/verses/user/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load collection");
  const data = await res.json();
  return {
    verses: Array.isArray(data?.verses) ? data.verses : [],
    notes: Array.isArray(data?.notes) ? data.notes : [],
  };
}

export async function addProfileNote(text: string): Promise<ProfileNoteRow> {
  const token = getAuthToken();
  if (!token) throw new Error("Not authenticated");
  const res = await apiFetch(`${API_URL}/verses/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("Failed to add note");
  return res.json();
}

export async function deleteProfileNote(noteId: string) {
  const token = getAuthToken();
  if (!token) throw new Error("Not authenticated");
  const res = await apiFetch(`${API_URL}/verses/notes/${encodeURIComponent(noteId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to delete note");
  return res.json();
}

const readCounted = new Set<string>();

/** Анонимный счётчик для админ-статистики: человек открыл главу (раз за сессию на главу, без текста и без привязки к человеку). */
export function trackBibleRead(bookId: string, chapter: number) {
  const token = getAuthToken();
  const key = `${bookId}:${chapter}`;
  if (!token || readCounted.has(key)) return;
  readCounted.add(key);
  void apiFetch(`${API_URL}/stats/bible-read`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bookId }),
  }).catch(() => undefined);
}
