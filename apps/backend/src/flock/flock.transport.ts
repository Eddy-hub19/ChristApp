import type { Socket } from 'socket.io';

/**
 * Ліміти черги відправки на клієнта (байти, що сокет не встиг віддати в мережу).
 * Мобільний клієнт, що завис (згорнули застосунок), перестає читати: ядро ще приймає кадри, а далі вони копичаться в памʼяті.
 *  - понад SOFT: необовʼязкове (таблиця лідерів, стрічка) не шлемо - клієнту потрібен лише актуальний стан;
 *  - понад HARD: зʼєднання закриваємо (клієнт перепідключиться й відновить овечку по токену).
 */
export const SEND_SOFT_LIMIT_BYTES = 256 * 1024;
export const SEND_HARD_LIMIT_BYTES = 1024 * 1024;
/**
 * Кадр стану `s` шлём надёжно, пока очередь клиента мала. Раньше он был всегда volatile: socket.io выбрасывает volatile-пакет,
 * если транспорт в этот момент занят записью, а перед `s` в том же тике уходят надёжные события (cm, sbs, sbh, sn...).
 * Итог: до 60% кадров состояния терялось (в «Снежках» ~4 из 10 в секунду), а с ними пропадал и разовый список игроков (скины).
 * При очереди больше STATE_STALE_BYTES (клиент отстаёт) возвращаемся к volatile: застарелый кадр не копим.
 */
export const STATE_STALE_BYTES = 16 * 1024;
/** Події, які можна пропустити для повільного клієнта (наступна версія прийде за секунду-дві). */
const SKIPPABLE = new Set(['l', 'z', 'cr', 'rn', 'wd', 'lv', 'sn', 'sk', 'fr', 'qf']);

/** Скільки байт сокет тримає в черзі відправки (0, якщо транспорт не віддає цифру). */
export function pendingBytes(sock: Socket): number {
  const t = (sock.conn as unknown as { transport?: { socket?: { bufferedAmount?: number } } } | undefined)?.transport;
  const n = t?.socket?.bufferedAmount;
  return typeof n === 'number' ? n : 0;
}

/**
 * Відправник пакетів арени через socket.io: стан - volatile (застарілий кадр на повільному каналі
 * не ставимо в чергу), решта (таблиця лідерів, смерть, welcome) - надійно, але з лімітом черги на клієнта.
 * Помилка відправки одному клієнту не повинна ламати тік арени - ловимо тут.
 *
 * Пробували "cork" (склеїти кадри тіка в один writev) - виграш ~2%, а лізе у нутрощі engine.io, тому прибрано.
 */
export function createSender(
  getSocket: (connKey: string) => Socket | undefined,
  limits = { soft: SEND_SOFT_LIMIT_BYTES, hard: SEND_HARD_LIMIT_BYTES },
) {
  return (
    connKey: string,
    event: string,
    payload: Uint8Array | object,
    reliable = false,
  ): void => {
    try {
      const sock = getSocket(connKey);
      if (!sock) return;
      const pending = pendingBytes(sock);
      if (pending > limits.hard) {
        sock.disconnect(true);
        return;
      }
      if (pending > limits.soft && SKIPPABLE.has(event)) return;
      if (payload instanceof Uint8Array) {
        const data = Buffer.from(
          payload.buffer,
          payload.byteOffset,
          payload.byteLength,
        );
        if (event === 's' && !reliable && pending > STATE_STALE_BYTES) sock.volatile.emit(event, data);
        else sock.emit(event, data);
      } else {
        // стан гоночного режиму - як `s`: застарілий кадр не накопичується для повільного клієнта
        if (event === 'rz') sock.volatile.emit(event, payload);
        else sock.emit(event, payload);
      }
    } catch {
      /* один клієнт не валить тік */
    }
  };
}
