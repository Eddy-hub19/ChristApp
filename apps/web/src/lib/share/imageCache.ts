import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Дисковый кеш динамических карточек: картинка рисуется один раз на версию содержимого. VPS слабый, поэтому
 * рисуем строго по одной, одинаковые запросы объединяем, а очередь и число файлов ограничены.
 */
const MAX_FILES = 600;
const MAX_BYTES = 60 * 1024 * 1024;
const MAX_WAITING = 10;
/** Новых картинок в минуту на весь сервер: перебор адресов не занимает процессор целиком. */
const MAX_RENDERS_PER_MINUTE = 30;

const dir = () => process.env.OG_CACHE_DIR || path.join(os.tmpdir(), "christapp-og");
const inflight = new Map<string, Promise<Buffer>>();
let tail: Promise<unknown> = Promise.resolve();
let waiting = 0;
let recent: number[] = [];

export class RenderBusyError extends Error {}

/** Старые файлы удаляются, пока кеш не уложится и по числу, и по размеру (незаконченные записи тоже считаются). */
async function prune() {
  const names = await readdir(dir());
  const files = await Promise.all(
    names.map(async (n) => {
      const info = await stat(path.join(dir(), n)).catch(() => null);
      return { n, at: info?.mtimeMs ?? 0, size: info?.size ?? 0 };
    }),
  );
  files.sort((a, b) => b.at - a.at);
  let bytes = 0;
  const extra = files.filter((f, i) => (bytes += f.size) > MAX_BYTES || i >= MAX_FILES);
  await Promise.all(extra.map(({ n }) => unlink(path.join(dir(), n)).catch(() => {})));
}

async function store(file: string, image: Buffer) {
  try {
    await mkdir(dir(), { recursive: true });
    await writeFile(`${file}.tmp`, image);
    await rename(`${file}.tmp`, file);
    await prune();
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
  recent = recent.filter((at) => at > Date.now() - 60_000);
  if (waiting >= MAX_WAITING || recent.length >= MAX_RENDERS_PER_MINUTE) throw new RenderBusyError();
  recent.push(Date.now());
  waiting++;
  const job = tail.then(async () => {
    // Отрисовка идёт в основном потоке: между картинками пропускаем вперёд накопившиеся запросы.
    await new Promise((resolve) => setImmediate(resolve));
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
