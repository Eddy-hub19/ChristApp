/**
 * Дельты списка «кто в сети» для общего чата. Раньше каждые 2 с при изменениях всем сокетам уходил ПОЛНЫЙ список id
 * (O(пользователи²) при «волне» входов/выходов). Теперь клиенты с поддержкой дельт получают только изменения.
 *
 * Протокол:
 *  - полный снимок `globalOnlineIds { ids, seq }` — при подключении/переподключении и по запросу (`getOnlineUsers`);
 *  - дельта `globalOnlineDelta { seq, added, removed }` — раз в 2 с, только если что-то изменилось, `seq` растёт на 1;
 *  - клиент применяет дельту только если `seq === последний + 1`; при пропуске запрашивает полный снимок.
 * Внутри окна для каждого id хранится ПОСЛЕДНЕЕ действие (не взаимозачёт): снимок, снятый посреди окна, может уже
 * содержать часть изменений, а повторное применение add/remove идемпотентно.
 */
export type OnlineDelta = { seq: number; added: string[]; removed: string[] };

export class OnlineDeltaBuffer {
  private current = 0;
  private readonly pending = new Map<string, boolean>();

  /** Номер последней разосланной дельты: версия, с которой совместим текущий снимок. */
  get seq() {
    return this.current;
  }

  record(userId: string, isOnline: boolean) {
    this.pending.set(userId, isOnline);
  }

  /** Забирает накопленные изменения (null — изменений нет) и увеличивает seq. */
  take(): OnlineDelta | null {
    if (this.pending.size === 0) return null;
    const added: string[] = [];
    const removed: string[] = [];
    for (const [id, online] of this.pending) (online ? added : removed).push(id);
    this.pending.clear();
    this.current += 1;
    return { seq: this.current, added, removed };
  }
}
