import { errorCollector, sourceOf } from './error-collector';
import { sanitize, sanitizeStack } from './sanitize';

describe('журнал ошибок: очистка и группировка', () => {
  beforeEach(() => errorCollector.drain());

  it('вырезает токены, пароли, почту, параметры адреса и длинный чужой текст', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.abcdefghij';
    const out = sanitize(
      `login user@mail.com password="hunter2" Authorization: Bearer ${jwt} at /reset?token=abc123 postgres://app:s3cret@db:5432/x content: 'личное сообщение' "${'а'.repeat(80)}"`,
    );
    for (const secret of ['user@mail.com', 'hunter2', jwt, 'abc123', 's3cret', 'личное сообщение', 'а'.repeat(60)]) expect(out).not.toContain(secret);
  });

  it('вырезает адрес и браузер пользователя', () => {
    const out = sanitize('login failed; ip=203.0.113.7; ua="Mozilla/5.0 (iPhone)"; peer 198.51.100.2');
    for (const s of ['203.0.113.7', 'Mozilla', '198.51.100.2']) expect(out).not.toContain(s);
  });

  it('аргументы запроса из ошибки Prisma не сохраняются', () => {
    const out = sanitize('\nInvalid `this.prisma.message.create()` invocation:\n\n{\n  data: {\n    content: "секрет",\n  }\n}\n\nArgument `roomId` is missing.');
    expect(out).toBe('Invalid `this.prisma.message.create()` invocation: Argument `roomId` is missing.');
  });

  it('из стека остаются только строки вызовов без параметров', () => {
    expect(sanitizeStack('Error: пароль 123\n    at f (https://x/app.js?t=secret:1:2)\n    at g (/a.ts:3:4)')).toBe('at f (https://x/app.js:1:2)\nat g (/a.ts:3:4)');
  });

  it('повторы с разными числами - одна группа со счётчиком и номерами запросов', () => {
    errorCollector.capture({ source: 'api', level: 'ERROR', message: 'timeout after 100 ms', requestId: 'req-1' });
    errorCollector.capture({ source: 'api', level: 'ERROR', message: 'timeout after 2500 ms', requestId: 'req-2' });
    errorCollector.capture({ source: 'web', level: 'ERROR', message: 'timeout after 100 ms' });
    const groups = errorCollector.drain();
    expect(groups.map((g) => g.count)).toEqual([2, 1]);
    expect(groups[0].occurrences.map((o) => o.requestId)).toEqual(['req-1', 'req-2']);
    expect(errorCollector.drain()).toEqual([]);
  });

  it('источник определяется по логгеру', () => {
    expect([sourceOf('KingdomGateway', 'save failed'), sourceOf('FlockGateway', 'x'), sourceOf('RadioGateway', 'x'), sourceOf('ExceptionsHandler', 'x')]).toEqual(['save', 'game', 'ws', 'api']);
  });
});
