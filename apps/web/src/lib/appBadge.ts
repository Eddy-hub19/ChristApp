/**
 * Лічильник на іконці PWA (Badging API). Сервер — єдине джерело правди: і push payload, і /push/unread-summary
 * несуть `unreadCount` + `badgeVersion` (монотонний). Стан {count, version} лежить в IndexedDB, спільному зі
 * Service Worker (public/sw.js: BADGE_DB / BADGE_STORE / BADGE_KEY), тож застарілий пуш не перетре свіжий
 * лічильник зі сторінки і навпаки.
 *
 * Підтримка: iOS 16.4+ / iPadOS (лише встановлене PWA), Android Chrome (якщо ОС показує крапку/число),
 * macOS і Windows (встановлене PWA в Chrome/Edge; Safari 17+ для Web Apps у Dock).
 */

type BadgeNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export type BadgeState = { count: number; version: number };

const BADGE_DB = "christapp-badge";
const BADGE_STORE = "state";
const BADGE_LOCK = "christapp-badge";
/** Ключі збігаються з public/sw.js: "current" — id поточного акаунта, "v:<user>" — останній знімок акаунта. */
const CURRENT_KEY = "current";
const stateKey = (userId: string) => `v:${userId}`;

/** Версія не старіша за збережену — приймаємо (рівна версія = той самий знімок, ідемпотентно). */
export function shouldAcceptBadge(
  stored: BadgeState | undefined | null,
  incomingVersion: number,
): boolean {
  return !stored || stored.version <= incomingVersion;
}

function openBadgeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BADGE_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(BADGE_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Усі зміни стану й setAppBadge — під спільним Web Lock зі Service Worker (без перегонів між вкладками та SW). */
function withBadgeLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  return locks?.request
    ? (locks.request(BADGE_LOCK, fn) as unknown as Promise<T>)
    : fn();
}

/** Сторінка — авторитет щодо поточного акаунта: фіксуємо його й приймаємо знімок, якщо версія не старіша. */
async function commitBadgeState(
  userId: string,
  state: BadgeState,
): Promise<boolean> {
  const db = await openBadgeDb();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(BADGE_STORE, "readwrite");
      const store = tx.objectStore(BADGE_STORE);
      let accepted = false;
      store.put(userId, CURRENT_KEY);
      const get = store.get(stateKey(userId));
      get.onsuccess = () => {
        if (!shouldAcceptBadge(get.result as BadgeState | undefined, state.version)) {
          return;
        }
        accepted = true;
        store.put(state, stateKey(userId));
      };
      tx.oncomplete = () => resolve(accepted);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function setNavigatorBadge(count: number) {
  const nav = navigator as BadgeNavigator;
  if (typeof nav.setAppBadge !== "function") {
    return;
  }
  if (count > 0) {
    await nav.setAppBadge(count);
  } else if (typeof nav.clearAppBadge === "function") {
    await nav.clearAppBadge();
  } else {
    await nav.setAppBadge(0);
  }
}

/**
 * Виставляє бейдж із серверного знімка акаунта `userId`. Застарілу версію ігнорує.
 * Якщо IndexedDB оновився, а setAppBadge впав — наступне оновлення з тією ж або новішою версією застосується
 * повторно (рівна версія приймається).
 */
export async function syncAppBadge(
  userId: string,
  count: number,
  version: number,
): Promise<boolean> {
  if (typeof navigator === "undefined" || !userId) {
    return false;
  }
  const safeCount = Math.max(0, Math.floor(count));
  return withBadgeLock(async () => {
    try {
      let accepted = true;
      if (typeof indexedDB !== "undefined") {
        try {
          accepted = await commitBadgeState(userId, { count: safeCount, version });
        } catch (error) {
          // IndexedDB недоступний (приватний режим) — працюємо без захисту від застарілих.
          console.warn("[badge] IndexedDB недоступний:", error);
        }
      }
      if (!accepted) {
        return false;
      }
      await setNavigatorBadge(safeCount);
      return true;
    } catch (error) {
      // Платформа без Badging API / немає дозволу — не критично.
      console.debug("[badge] не вдалося виставити бейдж:", error);
      return false;
    }
  });
}

/**
 * Вихід із акаунта: "current" = null (SW ігнорує пуші, доки хтось не увійде), стан усіх акаунтів видалено,
 * бейдж прибрано. Наступний користувач починає з чистого аркуша.
 */
export async function clearAppBadgeIfSupported() {
  if (typeof navigator === "undefined") {
    return;
  }
  await withBadgeLock(async () => {
    try {
      if (typeof indexedDB !== "undefined") {
        const db = await openBadgeDb();
        try {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(BADGE_STORE, "readwrite");
            const store = tx.objectStore(BADGE_STORE);
            store.clear();
            store.put(null, CURRENT_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          });
        } finally {
          db.close();
        }
      }
      await setNavigatorBadge(0);
    } catch (error) {
      console.debug("[badge] clear failed:", error);
    }
  });
}
