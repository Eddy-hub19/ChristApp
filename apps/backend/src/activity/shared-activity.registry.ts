/**
 * Совместные занятия для «Частых». Новая активность участвует в рейтинге, как только регистрирует источник:
 * `sharedActivity.register('chess', () => [{ users: [a, b] }])` - кто прямо сейчас чем-то занят вместе.
 * Раз в минуту ActivityService опрашивает источники и копит минуты по парам; в БД ничего не пишется, пока никто не играет.
 */
export type SharedGroup = {
  users: string[];
  /** Открытое пространство (общая арена, публичный зал): считаем только пары знакомых, не случайных соседей. */
  open?: boolean;
};

type Source = () => SharedGroup[];

const sources = new Map<string, Source>();
let inviteListener: ((a: string, b: string) => void) | undefined;

export const sharedActivity = {
  /** Приглашение принято: засчитывается обоим. */
  invite(a: string, b: string) {
    inviteListener?.(a, b);
  },
  onInvite(listener: (a: string, b: string) => void) {
    inviteListener = listener;
  },
  register(kind: string, source: Source) {
    sources.set(kind, source);
  },
  collect(): { kind: string; group: SharedGroup }[] {
    return [...sources].flatMap(([kind, source]) =>
      source().map((group) => ({ kind, group })),
    );
  },
};
