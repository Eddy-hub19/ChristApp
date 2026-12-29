import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Дисковый кеш динамических карточек: картинка рисуется один раз на версию содержимого. VPS слабый, поэтому
 * рисуем строго по одной, одинаковые запросы объединяем, а очередь и число файлов ограничены.
 */
const MAX_FILES = 600;
const MAX_WAITING = 20;

const dir = () => process.env.OG_CACHE_DIR || path.join(os.tmpdir(), "christapp-og");
const inflight = new Map<string, Promise<Buffer>>();
let tail: Promise<unknown> = Promise.resolve();
let waiting = 0;
let writes = 0;

export class RenderBusyError extends Error {}

async function prune() {
  const names = await readdir(dir());
  if (names.length <= MAX_FILES) return;
  const aged = await Promise.all(names.map(async (n) => ({ n, at: (await stat(path.join(dir(), n))).mtimeMs })));
  aged.sort((a, b) => a.at - b.at);
  await Promise.all(aged.slice(0, names.length - MAX_FILES + 50).map(({ n }) => unlink(path.join(dir(), n)).catch(() => {})));
}

async function store(file: string, image: Buffer) {
  try {
    await mkdir(dir(), { recursive: true });
    await writeFile(`${file}.tmp`, image);
    await rename(`${file}.tmp`, file);
    if (++writes % 25 === 0) await prune();
  } catch {
    /* диск недоступен: отдаём без кеша */
  }
}

/** `render` возвращает `complete: false`, если карточка вышла неполной (не скачался постер): такую не сохраняем. */
export async function cachedImage(version: string, render: () => Promise<{ jpeg: Buffer; complete: boolean }>): Promise<Buffer> {
  const file = path.join(dir(), `${version}.jpg`);
  try {
    return await readFile(file);
  } catch {
    /* ещё не рисовали */
  }
  const running = inflight.get(version);
  if (running) return running;
  if (waiting >= MAX_WAITING) throw new RenderBusyError();
  waiting++;
  const job = tail.then(async () => {
    const { jpeg, complete } = await render();
    if (complete) await store(file, jpeg);
    return jpeg;
  });
  tail = job.catch(() => {});
  inflight.set(version, job);
  try {
    return await job;
  } finally {
    waiting--;
    inflight.delete(version);
  }
}
