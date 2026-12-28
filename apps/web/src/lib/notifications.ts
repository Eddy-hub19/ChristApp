import { hasActivePushSubscription } from "@/lib/push";
import { stripLegacyReplyPrefix } from "@/lib/legacyReplyPrefix";
import { scripturePlainText } from "@/lib/sanitizeScriptureHtml";
import { parseFlockInvite } from "@/lib/flockInviteMessage";
import { parseKingdomInvite } from "@/lib/kingdomInviteMessage";
import { track } from "@/lib/analytics";

const VERSE_SHARE_META_PREFIX = "[[verse-share:";
const VERSE_SHARE_META_SUFFIX = "]]";

/** Максимум символов в тексте уведомления (как на сервере, push-text.ts): длинные сообщения не растягивают баннер. */
export const NOTIFICATION_BODY_MAX_LEN = 220;

function limitNotificationBody(text: string) {
  return text.length <= NOTIFICATION_BODY_MAX_LEN
    ? text
    : `${text.slice(0, NOTIFICATION_BODY_MAX_LEN - 1).trimEnd()}…`;
}

type ChatNotificationPayload = {
  title: string;
  body: string;
  targetUrl: string;
  tag?: string;
};

export function normalizeNotificationBody(rawBody: string) {
  return limitNotificationBody(buildNotificationBody(rawBody));
}

function buildNotificationBody(rawBody: string) {
  const withoutReply = stripLegacyReplyPrefix(String(rawBody ?? ""));
  if (parseFlockInvite(withoutReply)) return "🐑 Запрошення в Отару";
  if (parseKingdomInvite(withoutReply)) return "🏰 Запрошення в королівство";
  if (withoutReply.startsWith(VERSE_SHARE_META_PREFIX)) {
    const suffixIndex = withoutReply.indexOf(
      VERSE_SHARE_META_SUFFIX,
      VERSE_SHARE_META_PREFIX.length,
    );
    if (suffixIndex === -1) {
      return withoutReply.replace(/\s+/g, " ").trim();
    }
    const afterMeta = withoutReply
      .slice(suffixIndex + VERSE_SHARE_META_SUFFIX.length)
      .replace(/\s+/g, " ")
      .trim();
    return scripturePlainText(afterMeta) || afterMeta;
  }
  return withoutReply.replace(/\s+/g, " ").trim();
}

function isClientNotificationSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermissionIfNeeded(): Promise<NotificationPermission> {
  if (!isClientNotificationSupported()) {
    return "denied";
  }

  if (Notification.permission !== "default") {
    return Notification.permission;
  }

  try {
    const result = await Notification.requestPermission();
    if (result === "granted" || result === "denied") {
      track("notifications_permission", { result });
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function showChatNotification({
  title,
  body,
  targetUrl,
  tag,
}: ChatNotificationPayload): Promise<boolean> {
  if (
    !isClientNotificationSupported() ||
    Notification.permission !== "granted"
  ) {
    return false;
  }

  // Якщо пристрій уже підписаний на Web Push, сповіщення прийде із Service Worker.
  // Це захищає від дублів, коли чат відкрито у вкладці й сервер теж надсилає push.
  if (await hasActivePushSubscription()) {
    return false;
  }

  const normalizedBody = normalizeNotificationBody(body);
  if (!normalizedBody) {
    return false;
  }

  const notificationOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body: normalizedBody,
    icon: "/icon-192x192.png",
    badge: "/icon-192x192.png",
    tag,
    renotify: true,
    vibrate: [160, 80, 160],
    silent: false,
    data: {
      url: targetUrl,
    },
  };

  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration?.showNotification) {
        await registration.showNotification(title, notificationOptions);
        return true;
      }
    } catch {
      // Фолбек до конструктора Notification нижче.
    }
  }

  try {
    const fallbackNotification = new Notification(title, notificationOptions);
    fallbackNotification.onclick = () => {
      window.focus();
      window.location.href = targetUrl;
      fallbackNotification.close();
    };
    return true;
  } catch {
    return false;
  }
}
