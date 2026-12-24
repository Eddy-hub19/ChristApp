/**
 * Єдина фабрика ключів React Query. Усі `useQuery` / `setQueryData` / `invalidateQueries` беруть ключі звідси,
 * тож ієрархія (корінь → частини) видна в одному місці, а інвалідація по префіксу не розходиться з реальними ключами.
 * Старі експорти (`chatRoomHistoryQueryKey`, `watchRoomsQueryKey`, …) лишились тонкими обгортками над цією фабрикою.
 */
export const queryKeys = {
  auth: {
    root: ["auth", "me"] as const,
    me: (userId: string | undefined) =>
      ["auth", "me", userId ?? "none"] as const,
  },
  user: {
    directory: () => ["users", "directory"] as const,
    /** Общее число участников (без тестовых аккаунтов): приходит с первой страницей каталога. */
    directoryTotal: () => ["users", "directory-total"] as const,
    /** Курсор следующей страницы каталога: по нему панель участников подгружает остальных при прокрутке. */
    directoryCursor: () => ["users", "directory-cursor"] as const,
    search: (q: string) => ["users", "search", q] as const,
  },
  chat: {
    /** Список кімнат поточного користувача (наповнюється сокетом `myRooms`). */
    list: (userId: string | null | undefined) =>
      ["chat", "my-rooms", userId ?? "anonymous"] as const,
    history: (roomId: string | null | undefined) =>
      ["chat", "room-history", roomId ?? "none"] as const,
  },
  backgrounds: {
    state: (userId: string | undefined) => ["backgrounds", userId ?? "anonymous"] as const,
  },
  push: {
    unreadSummary: (userId: string | undefined) =>
      ["push", "unread-summary", userId ?? "anonymous"] as const,
    status: (userId: string | undefined) =>
      ["push", "status", userId ?? "anonymous"] as const,
  },
  wallet: {
    me: () => ["wallet", "me"] as const,
  },
  userStats: {
    byId: (userId: string) => ["user-stats", userId] as const,
  },
  friends: {
    list: () => ["friends", "list"] as const,
    relation: (userId: string) => ["friends", "relation", userId] as const,
  },
  cinema: {
    root: () => ["watch-rooms"] as const,
    rooms: (userId: string | undefined) =>
      ["watch-rooms", userId ?? "anonymous"] as const,
  },
  movies: {
    search: (lang: string, q: string) => ["movies", "search", lang, q] as const,
  },
  admin: {
    members: () => ["admin", "members"] as const,
    processes: () => ["admin", "processes"] as const,
    stats: (days: number) => ["admin", "stats", days] as const,
    announcements: () => ["admin", "announcements"] as const,
    whatsNewPopup: () => ["admin", "whatsNewPopup"] as const,
    tabBar: () => ["admin", "tabBar"] as const,
    bethlehem: () => ["admin", "bethlehem"] as const,
    bethlehemGifts: () => ["admin", "bethlehemGifts"] as const,
    promoCards: () => ["admin", "promoCards"] as const,
  },
  announcements: {
    active: () => ["announcements", "active"] as const,
    whatsNewPopup: () => ["announcements", "whatsNewPopup"] as const,
    tabBar: () => ["announcements", "tabBar"] as const,
    promoCards: () => ["announcements", "promoCards"] as const,
  },
  verses: {
    saved: () => ["verses", "saved"] as const,
    highlights: () => ["verses", "highlights"] as const,
    collection: (userId: string) => ["verses", "collection", userId] as const,
  },
  commentary: {
    chapter: (book: number, chapter: number) =>
      ["commentary", "chapter", book, chapter] as const,
    verse: (book: number, chapter: number, verse: number) =>
      ["commentary", "verse", book, chapter, verse] as const,
  },
  bible: {
    translations: () => ["bible", "translations"] as const,
    books: (translation: string) => ["bible", "books", translation] as const,
    chapters: (translation: string, bookId: string) =>
      ["bible", "chapters", translation, bookId] as const,
    chapterText: (translation: string, bookId: string, chapter: number) =>
      ["chapter", translation, bookId, chapter] as const,
    dailyBread: (translation: string) =>
      ["daily-bread", translation] as const,
  },
} as const;
