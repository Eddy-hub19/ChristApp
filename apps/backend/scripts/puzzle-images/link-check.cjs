'use strict';
/** Логика проверки ссылок (без сети по умолчанию: fetch передаётся параметром, поэтому тестируется на моках). */
const TIMEOUT_MS = 15_000;
const CONCURRENCY = 6;
const RECHECK_DELAY_MS = 1_500;

/** Один запрос: HEAD, а если сервер не умеет HEAD (405/501) - GET без чтения тела. */
async function probe(url, fetchImpl = fetch) {
  const run = async (method) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(url, { method, signal: ctl.signal, redirect: 'follow' });
      if (method === 'GET') await res.body?.cancel?.();
      return { status: res.status, type: res.headers.get('content-type') ?? '', bytes: Number(res.headers.get('content-length')) || null, cld: res.headers.get('x-cld-error') ?? undefined };
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    let r = await run('HEAD');
    if (r.status === 405 || r.status === 501) r = await run('GET');
    return r;
  } catch (e) {
    return { status: 0, type: '', bytes: null, error: e?.name === 'AbortError' ? 'timeout' : 'network' };
  }
}

function classify(r) {
  if (r.status === 404 || r.status === 410) return 'dead';
  if (r.status >= 200 && r.status < 300 && /^image\//i.test(r.type)) return 'ok';
  return 'temporary';
}

/** Спорные случаи (не ok) проверяются повторно; dead подтверждается только вторым 404/410. */
async function checkOne(item, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  let r = await probe(item.url, fetchImpl);
  let status = classify(r);
  if (status !== 'ok') {
    await sleep(RECHECK_DELAY_MS);
    const r2 = await probe(item.url, fetchImpl);
    const s2 = classify(r2);
    status = s2 === 'ok' ? 'ok' : status === 'dead' && s2 === 'dead' ? 'dead' : 'temporary';
    r = r2;
  }
  return { id: item.id, title: item.title, author: item.author, url: item.url, status, http: r.status, type: r.type, bytes: r.bytes, ...(r.cld ? { cloudinary: r.cld } : {}), ...(r.error ? { error: r.error } : {}) };
}

async function checkAll(items, fetchImpl = fetch, sleep) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await checkOne(items[i], fetchImpl, sleep);
      }
    }),
  );
  return out;
}


module.exports = { probe, classify, checkOne, checkAll, TIMEOUT_MS, CONCURRENCY };
