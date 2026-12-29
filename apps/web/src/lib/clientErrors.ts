/** Ошибки браузера уходят на сервер в журнал админки. Только текст ошибки, стек и путь без параметров. */

const MAX_PER_PAGE = 10;
/** Шум, с которым ничего не сделать: отмена запросов, расширения браузера, пропавшая сеть. */
const IGNORE = /ResizeObserver loop|AbortError|The operation was aborted|Failed to fetch|NetworkError|Load failed|Script error\.?$|chrome-extension:|moz-extension:/i;

export function createClientErrorReporter(send: (body: string) => void) {
  const seen = new Set<string>();
  return (error: unknown, fallbackMessage?: string): boolean => {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : (fallbackMessage ?? "");
    const stack = error instanceof Error ? (error.stack ?? "") : "";
    if (!message || IGNORE.test(message) || IGNORE.test(stack)) return false;
    if (seen.size >= MAX_PER_PAGE || seen.has(message)) return false;
    seen.add(message);
    send(JSON.stringify({ message: message.slice(0, 1000), stack: stack.slice(0, 4000), path: window.location.pathname.slice(0, 200) }));
    return true;
  };
}
