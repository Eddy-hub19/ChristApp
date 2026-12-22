// usage: node http-scenario.js <webPort> <label> <idleSec>
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const [port, label, idleSec] = [process.argv[2], process.argv[3], +process.argv[4] || 300];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const login = await (await fetch('http://localhost:3001/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf@t.io', password: 'secret12' }) })).json();
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 844 });
  let bucket = 'cold'; const counts = { cold: {}, idle: {}, background: {} }; const bytes = { cold: 0 };
  page.on('response', async r => { const u = new URL(r.url()); const rt = r.request().resourceType(); if (!['fetch','xhr'].includes(rt)) return; if (u.pathname.startsWith('/_next') || u.pathname.startsWith('/socket.io') || u.searchParams.has('_rsc')) return;
    const k = r.request().method() + ' ' + u.pathname; counts[bucket][k] = (counts[bucket][k] || 0) + 1;
    if (bucket === 'cold') { const l = +(r.headers()['content-length'] || 0); bytes.cold += l; } });
  await page.evaluateOnNewDocument(t => { localStorage.setItem('christ_access_token', t); localStorage.setItem('christapp:kingdom:news', 'seen'); }, login.access_token);
  await page.goto(`http://localhost:${port}/ru/chat`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(25000);
  // закрыть возможные модалки
  for (let i = 0; i < 3; i++) { await page.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/Не сейчас|Понятно|Закрыть|Later/i.test(b.textContent || '')) b.click(); }); await sleep(500); }
  bucket = 'idle'; await sleep(idleSec * 1000);
  bucket = 'background';
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(61000);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
  await sleep(8000);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const out = { label, idleSec, cold: { total: sum(counts.cold), by: counts.cold }, idle: { total: sum(counts.idle), by: counts.idle }, background: { total: sum(counts.background), by: counts.background } };
  fs.writeFileSync(`/private/tmp/claude-501/perf/http-${label}.json`, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
