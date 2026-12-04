import { HttpService } from '@nestjs/axios';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { of, throwError } from 'rxjs';
import { LopukhinParserService } from './lopukhin-parser.service';
import { buildDefaultOptions } from './lopukhin.config';

const HTML = `<div class="book">
  <p class="h5"><span class="bibText1"><a>Авд.1:1</a>.</span> <span class="quote">Видение Авдия.</span></p>
  <p class="txt">Толкование.</p></div>`;

type Reply = { status: number; data?: string; headers?: Record<string, string> };

function makeHttp(replies: Array<Reply | Error>) {
  const get = jest.fn(() => {
    const next = replies.length > 1 ? replies.shift()! : replies[0];
    return next instanceof Error
      ? throwError(() => next)
      : of({ data: '', headers: {}, ...next });
  });
  return { http: { get } as unknown as HttpService, get };
}

async function waitDone(service: LopukhinParserService) {
  for (let i = 0; i < 400; i++) {
    if (service.getStatus().state !== 'running') return service.getStatus();
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('parser did not finish');
}

describe('LopukhinParserService', () => {
  let dir: string;

  const create = (http: HttpService) =>
    new LopukhinParserService(http, undefined, {
      ...buildDefaultOptions(),
      outputDir: dir,
      delayMs: 1,
      minDelayMs: 1,
      retryBaseDelayMs: 1,
    });

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'lopukhin-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('парсит одну главу без записи на диск', async () => {
    const { http, get } = makeHttp([{ status: 200, data: HTML }]);
    const result = await create(http).parseSingleChapter('Obad', 1);
    expect(result).toMatchObject({ book: 'Obad', itemsCount: 1, versesCount: 1 });
    expect(get).toHaveBeenCalledWith(
      'https://azbyka.ru/otechnik/Lopuhin/tolkovaja_biblija_38/1',
      expect.objectContaining({
        timeout: 15000,
        headers: expect.objectContaining({
          'Accept-Language': 'ru-RU,ru;q=0.9',
          Referer: expect.any(String),
          'User-Agent': expect.any(String),
        }),
      }),
    );
  });

  it('проверяет книгу и номер главы', async () => {
    const service = create(makeHttp([{ status: 200, data: HTML }]).http);
    await expect(service.parseSingleChapter('Zzz', 1)).rejects.toThrow('Неизвестная книга');
    await expect(service.parseSingleChapter('Obad', 2)).rejects.toThrow('от 1 до 1');
  });

  it('повторяет запрос при 500 и 429, затем успех', async () => {
    const { http, get } = makeHttp([
      { status: 500 },
      { status: 429, headers: { 'retry-after': '0' } },
      { status: 200, data: HTML },
    ]);
    const result = await create(http).parseSingleChapter('Obad', 1);
    expect(result.itemsCount).toBe(1);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('сдаётся после 3 неудачных попыток', async () => {
    const { http, get } = makeHttp([new Error('ECONNRESET')]);
    await expect(create(http).parseSingleChapter('Obad', 1)).rejects.toThrow('3 попыток');
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('не повторяет запрос при 403', async () => {
    const { http, get } = makeHttp([{ status: 403 }]);
    await expect(create(http).parseSingleChapter('Obad', 1)).rejects.toThrow('HTTP 403');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('полный прогон пишет чекпоинт, файл книги и индекс; повторный запуск ничего не качает', async () => {
    const { http, get } = makeHttp([{ status: 200, data: HTML }]);
    const service = create(http);

    service.startParsing({ books: ['Obad'] });
    const first = await waitDone(service);
    expect(first).toMatchObject({
      state: 'completed',
      processedChapters: 1,
      resumedChapters: 0,
      itemsCount: 1,
      progressPercent: 100,
    });
    expect(first.errors).toEqual([]);
    expect(get).toHaveBeenCalledTimes(1);

    const book = JSON.parse(await readFile(join(dir, 'Obad.json'), 'utf8'));
    expect(book.itemsCount).toBe(1);
    await stat(join(dir, 'Obad', '1.json'));
    await stat(join(dir, 'index.json'));

    service.startParsing({ books: ['Obad'] });
    const second = await waitDone(service);
    expect(second).toMatchObject({ state: 'completed', resumedChapters: 1, itemsCount: 1 });
    expect(get).toHaveBeenCalledTimes(1); // без новых запросов, без дублей
  });

  it('ошибочная глава не попадает в чекпоинт и перекачивается при следующем запуске', async () => {
    const failing = makeHttp([{ status: 500 }]);
    const service = create(failing.http);
    service.startParsing({ books: ['Obad'] });
    const failed = await waitDone(service);
    expect(failed.errors).toHaveLength(1);
    await expect(stat(join(dir, 'Obad', '1.json'))).rejects.toThrow();

    const ok = makeHttp([{ status: 200, data: HTML }]);
    const retry = create(ok.http);
    retry.startParsing({ books: ['Obad'] });
    expect((await waitDone(retry)).errors).toEqual([]);
    expect(ok.get).toHaveBeenCalledTimes(1);
  });

  it('404 помечает главу как отсутствующую и не считает её ошибкой', async () => {
    const { http } = makeHttp([{ status: 404 }]);
    const service = create(http);
    service.startParsing({ books: ['Obad'] });
    const status = await waitDone(service);
    expect(status.errors).toEqual([]);
    const file = JSON.parse(await readFile(join(dir, 'Obad', '1.json'), 'utf8'));
    expect(file).toMatchObject({ notFound: true, items: [] });
  });

  it('останавливается по stopParsing и позволяет продолжить', async () => {
    const { http } = makeHttp([{ status: 200, data: HTML }]);
    const service = create(http);
    service.startParsing({ books: ['Ruth', 'Obad'] });
    service.stopParsing();
    const status = await waitDone(service);
    expect(status.state).toBe('stopped');
    expect(status.finishedAt).not.toBeNull();
  });

  it('не даёт запустить второй прогон и проверяет параметры', async () => {
    const service = create(makeHttp([{ status: 200, data: HTML }]).http);
    expect(() => service.startParsing({ books: ['Nope'] })).toThrow('Неизвестная книга');
    expect(() => service.startParsing({ saveToDb: true })).toThrow('PrismaService');
    service.startParsing({ books: ['Obad'] });
    expect(() => service.startParsing({ books: ['Obad'] })).toThrow('уже запущен');
    await waitDone(service);
  });

  it('saveToPrisma без PrismaService возвращает 0', async () => {
    const service = create(makeHttp([{ status: 200 }]).http);
    await expect(service.saveToPrisma([])).resolves.toBe(0);
  });
});
