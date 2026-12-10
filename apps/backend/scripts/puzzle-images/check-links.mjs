#!/usr/bin/env node
/**
 * Проверка живости ссылок на картины для «Пазлов». Только чтение, ключи не нужны (публичные URL).
 *
 *   npm run puzzle:check-links                    - проверить каталог (images.json), короткий отчёт
 *   npm run puzzle:check-links -- --json out.json - дополнительно записать полный отчёт
 *   npm run puzzle:check-links -- --file urls.json - проверить свой список [{id, url}] (например, «Мои картинки»)
 *
 * Статусы: ok | dead (404/410 дважды подряд, подтверждено) | temporary (таймаут, 5xx, сеть, другие коды - НЕ считать удалённой).
 * Код выхода 1, если есть dead; 0 иначе. В обязательный CI не входит: сеть не должна ломать сборку.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { checkAll } = createRequire(import.meta.url)('./link-check.cjs');
const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/chat/puzzle/data/images.json');
async function main() {
  const args = process.argv.slice(2);
  const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const file = arg('--file');
  const items = file ? JSON.parse(await readFile(file, 'utf8')) : JSON.parse(await readFile(DATA, 'utf8')).images;
  const results = await checkAll(items.map((i) => ({ id: i.id, url: i.url, title: i.title, author: i.author })));
  const by = (s) => results.filter((r) => r.status === s);
  const report = { checkedAt: new Date().toISOString(), total: results.length, ok: by('ok').length, dead: by('dead').map(({ id, title, author, http }) => ({ id, title, author, http })), temporary: by('temporary').map(({ id, title, author, http, error }) => ({ id, title, author, http, error })) };
  console.log(JSON.stringify(report, null, 2));
  const out = arg('--json');
  if (out) await writeFile(out, JSON.stringify({ ...report, results }, null, 2));
  process.exit(report.dead.length > 0 ? 1 : 0);
}

await main();
