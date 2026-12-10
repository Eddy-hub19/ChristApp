import type { FeedItem } from "./FlockChatFeed";

/**
 * Лента чата игры живёт ВНЕ React-дерева игры. Раньше каждое сообщение делало setState в FlockMiniGame (огромный компонент:
 * HUD, таблица, кнопки, панели), и перерисовывалась вся игра; теперь сообщение перерисовывает только саму ленту.
 * Подписка - useSyncExternalStore в FlockChatFeed. Хранит не больше FEED_MAX последних сообщений.
 */
export const FEED_MAX = 50;

let items: readonly FeedItem[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

const emit = () => {
  for (const l of listeners) l();
};

export const feedStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  getSnapshot: (): readonly FeedItem[] => items,
  getServerSnapshot: (): readonly FeedItem[] => items,
  push(m: Omit<FeedItem, "id">) {
    items = [...items.slice(-(FEED_MAX - 1)), { ...m, id: ++nextId }];
    emit();
  },
  clear() {
    if (items.length === 0) return;
    items = [];
    emit();
  },
};
