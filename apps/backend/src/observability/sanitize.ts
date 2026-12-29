/**
 * Что попадает в журнал ошибок: без паролей, токенов, писем, переписки и параметров запросов.
 * Лучше потерять часть текста ошибки, чем сохранить чужое сообщение.
 */
const RULES: Array<[RegExp, string]> = [
  [/eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}/g, '[token]'],
  [/\bBearer\s+[^\s"',;]+/gi, 'Bearer [token]'],
  [/\b((?:pass(?:word|wd)?|secret|token|api[_-]?key|authorization|cookie|content|text|body)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|`[^`]*`|[^\s,;}]+)/gi, '$1[hidden]'],
  [/\b(postgres(?:ql)?|redis|amqp|mongodb|https?):\/\/[^\s/@]*:[^\s/@]*@/gi, '$1://[hidden]@'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]'],
  [/\b(?:ip|ua|userAgent)=("[^"]*"|[^;\n]*)/gi, 'client=[hidden]'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[ip]'],
  [/\b(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}\b/gi, '[ip]'],
  [/(\/[\w\-./:%]*)\?[^\s"')]*/g, '$1?[query]'],
  [/\b[A-Za-z0-9_-]{32,}\b/g, '[long]'],
  [/(["'`«])[^"'`«»\n]{60,}(["'`»])/g, '$1[long text]$2'],
];

export const MESSAGE_MAX = 600;

export function sanitize(input: unknown, max = MESSAGE_MAX): string {
  let s = typeof input === 'string' ? input : input instanceof Error ? input.message : safeString(input);
  // ошибки Prisma повторяют в тексте аргументы запроса (в них бывают тексты сообщений): оставляем начало и итог
  if (/Invalid `[^`]*` invocation/.test(s)) {
    const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
    const head = lines.find((l) => /invocation/.test(l)) ?? 'Invalid query';
    const tail = lines[lines.length - 1];
    s = tail && tail !== head && !/[{}]/.test(tail) ? `${head} ${tail}` : head;
  }
  for (const [re, to] of RULES) s = s.replace(re, to);
  return s.slice(0, max);
}

/** Из стека берём только строки «at …»: первая часть повторяет сообщение целиком. */
export function sanitizeStack(stack: unknown): string | null {
  if (typeof stack !== 'string') return null;
  const frames = stack
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('at ') || /^[\w$.<>]*@\S+:\d+:\d+$/.test(l))
    .slice(0, 20)
    .map((l) => l.replace(/\?[^\s:)]*/g, '').slice(0, 250));
  return frames.length ? frames.join('\n') : null;
}

function safeString(v: unknown): string {
  if (v === null || v === undefined || typeof v !== 'object') return String(v);
  // объект целиком не пишем: в нём могут быть данные пользователя
  const o = v as { message?: unknown; code?: unknown; name?: unknown };
  return [o.name, o.code, o.message].filter((x) => typeof x === 'string').join(' ') || '[object]';
}
