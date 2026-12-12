// v14 → v15: бейдж через self.navigator + версійний IndexedDB-захист від застарілих пушів.
// v13 → v14: сброс кешей после смены заставки (новый зелёный фон с овечкой).
// v10 → v11: сброс кешей, чтобы PWA не жил со старой HTML-оболочкой и старыми чанками после релиза «Отары» (смарагди, «Арена»).
// v9 → v10: файлы /_next/static/ (имя содержит хеш содержимого, не меняются) теперь cache-first, а не
// stale-while-revalidate: без лишней сетевой проверки на каждый чанк. Остальная статика - как раньше (SWR),
// приватные ответы (запросы с Authorization) по-прежнему не кешируются.
// v8 → v9: HTML-оболонка з v8 могла містити застарілі <head> (напр. інший
// apple-mobile-web-app-status-bar-style) і жила вічно через stale-while-revalidate,
// бо сам sw.js між релізами не мінявся — версію піднімайте щоразу, коли міняється
// що-небудь у SHELL_URLS/APP_SHELL чи стратегії кешування, інакше browser не
// побачить новий service worker і не оновить кеш.
const STATIC_CACHE = "christapp-static-v15";
const RUNTIME_CACHE = "christapp-runtime-v15";
/** SWR для cross-origin GET к Nest API (ключ кеша = полный Request, включая Authorization). */
const API_SWR_CACHE = "christapp-api-swr-v15";
const OFFLINE_URL = "/offline";
/** Скільки чекати мережу для HTML-оболонки, перш ніж повернути закешовану версію. */
const SHELL_NETWORK_TIMEOUT_MS = 1500;

/**
 * Локалізовані корені застосунку (той самий екран, що й `start_url` у manifest) —
 * кешуємо саму HTML-оболонку, щоб при повторному запуску вона малювалась миттєво
 * з кешу, а не чекала на мережу (див. `SHELL_URLS` нижче).
 */
const SHELL_URLS = ["/en", "/ru", "/ua"];

const APP_SHELL = [
  ...SHELL_URLS,
  OFFLINE_URL,
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key !== STATIC_CACHE &&
                key !== RUNTIME_CACHE &&
                key !== API_SWR_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Прибирає зі шторки всі сповіщення однієї кімнати й виставляє бейдж. */
async function dismissRoomNotifications(roomId, badge) {
  try {
    const shown = await self.registration.getNotifications();
    for (const notification of shown) {
      if (!roomId || notification.data?.roomId === roomId) {
        notification.close();
      }
    }
  } catch {
    // getNotifications підтримується не всюди
  }

  if (badge) {
    await applyBadge(badge, "read-sync");
  }
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  // Кімнату прочитано на цьому пристрої — сповіщення з неї більше не потрібні.
  if (event.data?.type === "CHAT_ROOM_READ") {
    const roomId =
      typeof event.data.roomId === "string" ? event.data.roomId : undefined;
    const badge = normalizeBadge(
      event.data.unreadCount,
      event.data.badgeVersion,
      event.data.badgeUserId,
    );
    event.waitUntil(dismissRoomNotifications(roomId, badge));
  }

  /**
   * Клієнт зловив ChunkLoadError (сторінка з кешу посилається на JS/CSS чанки
   * старого білда, яких вже нема на сервері після нового деплою) — прибираємо
   * закешовану оболонку, щоб наступний reload забрав свіжий HTML з мережі,
   * а не ту саму застарілу відповідь.
   */
  if (event.data?.type === "INVALIDATE_SHELL") {
    event.waitUntil(
      caches
        .open(STATIC_CACHE)
        .then((cache) =>
          Promise.all(SHELL_URLS.map((shellUrl) => cache.delete(shellUrl))),
        ),
    );
  }
});

function isNavigationRequest(request) {
  return request.mode === "navigate";
}

function isStaticAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/_next/image") ||
      /\.(?:js|css|png|jpg|jpeg|svg|webp|avif|ico|woff2?|ttf)$/i.test(
        url.pathname,
      ))
  );
}

function isHttpOrHttps(url) {
  return url.protocol === "http:" || url.protocol === "https:";
}

/**
 * Не перехватываем: не-GET, WebSocket-прокси, явные auth-эндпоинты.
 * GET к API с Bearer кешируются отдельно (разные заголовки → разные записи в Cache API).
 */
function shouldBypassSwFetch(request) {
  const url = new URL(request.url);
  const authorization = request.headers.get("authorization");

  if (!isHttpOrHttps(url)) {
    return true;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return true;
  }

  if (typeof authorization === "string" && authorization.trim()) {
    return true;
  }

  if (url.pathname.startsWith("/socket.io/")) {
    return true;
  }

  /**
   * YouTube IFrame API, прев'ю й відеопотоки «Кіношки»: SWR-кеш для Nest API їм не підходить,
   * а CSP самого sw.js (connect-src) не пускає fetch до цих доменів.
   */
  if (
    /(^|\.)(youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|ggpht\.com)$/.test(
      url.hostname,
    )
  ) {
    return true;
  }

  /**
   * Аналитика (Google Tag Manager / GA4): скрипты контейнера и пиксели не кешируем и не перехватываем —
   * иначе SWR-кеш отдавал бы устаревший gtm.js, а CSP самого sw.js не пускает fetch к этим доменам.
   */
  if (
    /(^|\.)(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net)$/.test(
      url.hostname,
    )
  ) {
    return true;
  }

  const p = url.pathname;
  if (p === "/login" || p === "/register") {
    return true;
  }
  if (p.includes("/auth/me")) {
    return true;
  }
  if (p.includes("/auth/refresh") || p.includes("/auth/logout")) {
    return true;
  }
  /** Персональные данные + счётчики: SWR ломал превью и бейджи в списке чатов. */
  if (p.includes("/push/unread-summary")) {
    return true;
  }

  return false;
}

async function networkFirst(request) {
  const requestUrl = new URL(request.url);
  const canUseCacheApi = isHttpOrHttps(requestUrl);

  try {
    const response = await fetch(request);

    if (canUseCacheApi && response && response.ok) {
      try {
        const cache = await caches.open(RUNTIME_CACHE);
        await cache.put(request, response.clone());
      } catch {
        // chrome-extension: и др. схемы не кладутся в Cache
      }
    }

    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }

    if (isNavigationRequest(request)) {
      const offlinePage = await caches.match(OFFLINE_URL);
      if (offlinePage) {
        return offlinePage;
      }
    }

    throw error;
  }
}

/**
 * Мережа першою (з коротким таймаутом), кеш — лише як фолбек. На відміну від
 * stale-while-revalidate, зміни в <head> (напр. statusBarStyle) доходять до
 * користувача одразу при нормальній мережі, а не залишаються непоміченими,
 * доки хтось не спіймає помилку чи не перевстановить застосунок.
 */
async function networkFirstWithTimeout(request, timeoutMs) {
  const cache = await caches.open(STATIC_CACHE);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(request, { signal: controller.signal });
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    if (isNavigationRequest(request)) {
      const offlinePage = await caches.match(OFFLINE_URL);
      if (offlinePage) {
        return offlinePage;
      }
    }
    return new Response("", { status: 504, statusText: "Gateway Timeout" });
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Неизменяемые файлы с хешем в имени: из кеша без обращения к сети, при промахе - сеть и запись в кеш. */
async function cacheFirstImmutable(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const requestUrl = new URL(request.url);
  const canUseCacheApi = isHttpOrHttps(requestUrl);

  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (canUseCacheApi && response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  if (isNavigationRequest(request)) {
    const offlinePage = await caches.match(OFFLINE_URL);
    if (offlinePage) {
      return offlinePage;
    }
  }

  return new Response("", { status: 504, statusText: "Gateway Timeout" });
}

/** Stale-While-Revalidate для JSON/API на другом origin (Nest). */
async function staleWhileRevalidateApi(request) {
  const requestUrl = new URL(request.url);
  const canUseCacheApi = isHttpOrHttps(requestUrl);

  const cache = await caches.open(API_SWR_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (canUseCacheApi && response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    void networkPromise;
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  return new Response("", { status: 504, statusText: "Gateway Timeout" });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (shouldBypassSwFetch(request)) {
    return;
  }

  const url = new URL(request.url);

  if (isNavigationRequest(request)) {
    // Оболонка застосунку: мережа першою (до ~1.5с) — зміни в <head> (мета-теги,
    // тема) доходять одразу. Кеш — тільки фолбек на офлайн/повільну мережу,
    // не основне джерело даних (раніше тут був stale-while-revalidate, і саме
    // тому оновлення statusBarStyle «застрягло» в кеші попередньої версії).
    if (SHELL_URLS.includes(url.pathname)) {
      event.respondWith(
        networkFirstWithTimeout(request, SHELL_NETWORK_TIMEOUT_MS),
      );
      return;
    }
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirstImmutable(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (url.origin !== self.location.origin) {
    event.respondWith(staleWhileRevalidateApi(request));
    return;
  }
});

function parsePushPayload(event) {
  if (!event.data) {
    return {
      title: "ChristApp",
      body: "Новое сообщение в чате",
      targetUrl: "/chat",
      roomId: "unknown",
      messageId: "",
      badge: undefined,
    };
  }

  try {
    const payload = event.data.json();
    // Нові пуші: unreadCount + badgeVersion. Старі (до версіонування): badgeCount без версії —
    // тоді версією вважаємо час створення пуша, щоб запізнілий пуш не перетирав свіжіший лічильник.
    const badge = normalizeBadge(
      payload?.unreadCount ?? payload?.badgeCount,
      payload?.badgeVersion ??
        (typeof payload?.createdAt === "string"
          ? Date.parse(payload.createdAt)
          : undefined),
      payload?.badgeUserId,
    );

    return {
      title:
        typeof payload?.title === "string" && payload.title.trim()
          ? payload.title
          : "ChristApp",
      body:
        typeof payload?.body === "string" && payload.body.trim()
          ? payload.body
          : "Новое сообщение в чате",
      targetUrl:
        typeof payload?.targetUrl === "string" ? payload.targetUrl : "/chat",
      roomId: typeof payload?.roomId === "string" ? payload.roomId : "unknown",
      senderId:
        typeof payload?.senderId === "string" ? payload.senderId : undefined,
      createdAt:
        typeof payload?.createdAt === "string" ? payload.createdAt : undefined,
      messageId:
        typeof payload?.messageId === "string" ? payload.messageId : "",
      badge,
      kind: payload?.kind === "read-sync" ? payload.kind : undefined,
      readRoomId:
        typeof payload?.readRoomId === "string"
          ? payload.readRoomId
          : undefined,
    };
  } catch {
    return {
      title: "ChristApp",
      body: "Новое сообщение в чате",
      targetUrl: "/chat",
      roomId: "unknown",
      messageId: "",
      badge: undefined,
    };
  }
}

/** Приводить лічильник і версію до чисел; без валідної пари повертає undefined (бейдж не чіпаємо). */
function normalizeBadge(countRaw, versionRaw, userIdRaw) {
  if (typeof countRaw !== "number" || !Number.isFinite(countRaw)) {
    return undefined;
  }
  const version =
    typeof versionRaw === "number" && Number.isFinite(versionRaw)
      ? versionRaw
      : Date.now();
  return {
    count: Math.max(0, Math.floor(countRaw)),
    version,
    userId: typeof userIdRaw === "string" && userIdRaw ? userIdRaw : undefined,
  };
}

/**
 * Стан бейджа в IndexedDB, спільний зі сторінкою (src/lib/appBadge.ts) — назви БД/стору/ключів мають збігатися.
 *  - "current"  → id акаунта, що зараз увійшов (null — вийшов; undefined — ще не відомо);
 *  - "v:<user>" → { count, version } останнього застосованого знімка цього акаунта.
 * Стан по акаунтах розділений: push іншого акаунта не чіпає бейдж поточного.
 */
const BADGE_DB = "christapp-badge";
const BADGE_STORE = "state";
const BADGE_LOCK = "christapp-badge";

function openBadgeDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BADGE_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(BADGE_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Атомарно (одна readwrite-транзакція) вирішує, чи приймати знімок.
 * Повертає true, якщо бейдж треба виставити.
 */
async function commitBadgeState(badge) {
  const db = await openBadgeDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BADGE_STORE, "readwrite");
      const store = tx.objectStore(BADGE_STORE);
      let accepted = false;
      const getCurrent = store.get("current");
      getCurrent.onsuccess = () => {
        const current = getCurrent.result;
        // Користувач явно вийшов або в системі інший акаунт — чужий лічильник не показуємо.
        if (current === null) return;
        if (badge.userId && current && current !== badge.userId) return;
        const key = "v:" + (badge.userId || current || "anon");
        const getPrev = store.get(key);
        getPrev.onsuccess = () => {
          const prev = getPrev.result;
          // Рівна версія = той самий знімок: приймаємо (повторне застосування після збою setAppBadge).
          if (prev && prev.version > badge.version) return;
          accepted = true;
          store.put({ count: badge.count, version: badge.version }, key);
        };
      };
      tx.oncomplete = () => resolve(accepted);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Серіалізує «запис стану + setAppBadge» між SW і всіма вкладками (Web Locks), інакше можливий перегон. */
function withBadgeLock(fn) {
  const locks = self.navigator && self.navigator.locks;
  if (locks && typeof locks.request === "function") {
    return locks.request(BADGE_LOCK, fn);
  }
  return fn();
}

/**
 * Виставляє бейдж іконки PWA. Badging API у Service Worker живе на `self.navigator`
 * (на ServiceWorkerRegistration методів setAppBadge/clearAppBadge НЕМАЄ).
 * Застарілі події (version < збереженої) відкидаються. Якщо setAppBadge впав після оновлення стану —
 * той самий знімок (рівна версія) застосується повторно при наступній синхронізації.
 */
function applyBadge(badge, source) {
  return withBadgeLock(async () => {
    const nav = self.navigator;
    try {
      let accepted = true;
      try {
        accepted = await commitBadgeState(badge);
      } catch (error) {
        // IndexedDB недоступний (приватний режим тощо) — без захисту від застарілих, але бейдж не губимо.
        console.warn("[badge] IndexedDB недоступний:", error);
      }
      if (!accepted) {
        console.debug("[badge] stale/foreign ignored", { source, ...badge });
        return;
      }
      if (typeof nav.setAppBadge !== "function") {
        console.debug("[badge] Badging API недоступний у SW", { source });
        return;
      }
      if (badge.count > 0) {
        await nav.setAppBadge(badge.count);
      } else if (typeof nav.clearAppBadge === "function") {
        await nav.clearAppBadge();
      } else {
        await nav.setAppBadge(0);
      }
      console.debug("[badge] applied", { source, ...badge });
    } catch (error) {
      console.warn("[badge] не вдалося виставити бейдж:", { source, error });
    }
  });
}

/** Просить відкриті вікна освіжити зведення непрочитаного (сторінка звіряє бейдж із сервером). */
async function notifyClientsUnreadChanged() {
  try {
    const list = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    for (const client of list) {
      client.postMessage({ type: "UNREAD_CHANGED" });
    }
  } catch {
    // не критично
  }
}

self.addEventListener("push", (event) => {
  const payload = parsePushPayload(event);
  const registration = self.registration;

  // Службовий пуш: користувач прочитав кімнату на іншому пристрої.
  // Нічого не показуємо — лише прибираємо сповіщення цієї кімнати й правимо бейдж.
  if (payload.kind === "read-sync") {
    event.waitUntil(
      dismissRoomNotifications(payload.readRoomId, payload.badge).then(
        notifyClientsUnreadChanged,
      ),
    );
    return;
  }

  // Кожне повідомлення — окреме сповіщення: тег унікальний (msg-<id>), нове не підміняє попереднє.
  // Для подій без id повідомлення (запрошення) сервер теж шле унікальний messageId; на випадок
  // старого пуша без нього тег добудовуємо з кімнати й часу, а не з самої кімнати (інакше вони б склеювались).
  const tag =
    payload.messageId && payload.messageId.length > 0
      ? `msg-${payload.messageId}`
      : `evt-${payload.roomId}-${payload.createdAt || Date.now()}`;

  const ts = Date.parse(payload.createdAt || "") || Date.now();

  // Усе в одному waitUntil: SW не засне, поки не показано сповіщення й не виставлено бейдж.
  // Збій однієї частини не скасовує іншу (allSettled), а помилки показу сповіщення не ковтаємо.
  event.waitUntil(
    (async () => {
      // Страховка: длинный текст (например, толкование) не должен растягивать уведомление.
      const body =
        payload.body.length > 220
          ? `${payload.body.slice(0, 219).trimEnd()}…`
          : payload.body;
      const show = registration.showNotification(payload.title, {
        body,
        icon: "/icon-192x192.png",
        badge: "/icon-192x192.png",
        tag,
        renotify: true,
        vibrate: [160, 80, 160],
        timestamp: ts,
        silent: false,
        requireInteraction: false,
        data: {
          url: payload.targetUrl,
          roomId: payload.roomId,
          senderId: payload.senderId,
          createdAt: payload.createdAt,
          messageId: payload.messageId,
        },
      });
      const badge = payload.badge
        ? applyBadge(payload.badge, "push")
        : Promise.resolve();

      const [shown] = await Promise.allSettled([show, badge]);
      await notifyClientsUnreadChanged();
      if (shown.status === "rejected") {
        console.error("[push] showNotification failed:", shown.reason);
        throw shown.reason;
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetPath =
    typeof event.notification?.data?.url === "string"
      ? event.notification.data.url
      : "/chat";
  const destinationUrl = new URL(targetPath, self.location.origin);

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          const clientUrl = new URL(client.url);
          if (
            clientUrl.pathname === destinationUrl.pathname &&
            "focus" in client
          ) {
            return client.focus();
          }
        }

        for (const client of clientList) {
          if ("navigate" in client && "focus" in client) {
            return client
              .navigate(destinationUrl.toString())
              .then(() => client.focus());
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(destinationUrl.toString());
        }

        return undefined;
      }),
  );
});
