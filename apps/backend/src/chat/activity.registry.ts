/**
 * «Чем занят пользователь в приложении»: играет, смотрит кино, слушает радио.
 * Источник - сами шлюзы (Отара, кинотеатр, радио): они отмечают вход и выход по сокету, поэтому статус не зависит от того,
 * какой экран сейчас открыт, и сам пропадает при разрыве сокета. У человека может быть несколько сокетов (вкладки) -
 * статус держится, пока жив хотя бы один. Если занятий несколько, показываем самое «заметное»: кино > игра > радио.
 * Реестр только в памяти одного процесса (как `presence`).
 */
export type UserActivityKind = 'cinema' | 'game' | 'radio';

export type UserActivity = {
  kind: UserActivityKind;
  /** Для kind = 'game': какая игра (сейчас 'flock'). */
  game?: string;
};

type Change = { userId: string; activity: UserActivity | null };
type Listener = (change: Change) => void;

const PRIORITY: UserActivityKind[] = ['cinema', 'game', 'radio'];

export class ActivityRegistry {
  /** userId -> «kind|game» -> id сокетов, которые сейчас этим заняты. */
  private readonly byUser = new Map<string, Map<string, Set<string>>>();
  private readonly shown = new Map<string, UserActivity>();
  private readonly listeners = new Set<Listener>();

  onChange(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  add(userId: string, socketId: string, activity: UserActivity) {
    const key = keyOf(activity);
    const kinds = this.byUser.get(userId) ?? new Map<string, Set<string>>();
    const sockets = kinds.get(key) ?? new Set<string>();
    sockets.add(socketId);
    kinds.set(key, sockets);
    this.byUser.set(userId, kinds);
    this.recompute(userId);
  }

  remove(userId: string, socketId: string, activity: UserActivity) {
    const kinds = this.byUser.get(userId);
    const key = keyOf(activity);
    const sockets = kinds?.get(key);
    if (!kinds || !sockets) return;
    sockets.delete(socketId);
    if (sockets.size === 0) kinds.delete(key);
    this.recompute(userId);
  }

  /** Сокет закрылся: снимаем с него все занятия. */
  removeSocket(userId: string, socketId: string) {
    const kinds = this.byUser.get(userId);
    if (!kinds) return;
    for (const [key, sockets] of kinds) {
      sockets.delete(socketId);
      if (sockets.size === 0) kinds.delete(key);
    }
    this.recompute(userId);
  }

  get(userId: string): UserActivity | null {
    return this.shown.get(userId) ?? null;
  }

  /** Все текущие занятия: userId -> активность (для клиента при подключении). */
  snapshot(): Record<string, UserActivity> {
    return Object.fromEntries(this.shown);
  }

  reset() {
    this.byUser.clear();
    this.shown.clear();
  }

  private recompute(userId: string) {
    const kinds = this.byUser.get(userId);
    let next: UserActivity | null = null;
    if (kinds && kinds.size > 0) {
      const keys = [...kinds.keys()];
      for (const kind of PRIORITY) {
        const key = keys.find((k) => k.split('|')[0] === kind);
        if (key) {
          const [, game] = key.split('|');
          next = game ? { kind, game } : { kind };
          break;
        }
      }
    } else {
      this.byUser.delete(userId);
    }
    const prev = this.shown.get(userId) ?? null;
    if (sameActivity(prev, next)) return;
    if (next) this.shown.set(userId, next);
    else this.shown.delete(userId);
    for (const listener of this.listeners) listener({ userId, activity: next });
  }
}

function keyOf(a: UserActivity) {
  return a.game ? `${a.kind}|${a.game}` : a.kind;
}

function sameActivity(a: UserActivity | null, b: UserActivity | null) {
  return a?.kind === b?.kind && a?.game === b?.game;
}

export const userActivity = new ActivityRegistry();
