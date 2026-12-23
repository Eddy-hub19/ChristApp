const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const login = await (await fetch('http://localhost:3001/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf@t.io', password: 'secret12' }) })).json();
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  const reqs = []; page.on('response', r => { const u = new URL(r.url()); if (u.pathname.endsWith('/users')) reqs.push(u.search.slice(0, 40)); });
  await page.evaluateOnNewDocument(t => { localStorage.setItem('christ_access_token', t); localStorage.setItem('christapp:kingdom:news', 'seen'); localStorage.setItem('christapp:chatLayout', 'split'); }, login.access_token);
  await page.goto('http://localhost:3000/ru/chat/00000000-0000-0000-0000-000000000001', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(12000);
  const opened = await page.evaluate(() => { const b = document.querySelector('button[aria-label="Участники чата"]'); if (!b) return false; b.click(); return true; });
  await sleep(2500);
  console.log('sentinel', await page.evaluate(() => { const e = document.querySelector('[data-load-more]'); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, h: r.height, vh: innerHeight }; }));
  const count = () => page.evaluate(() => document.querySelectorAll('aside li button, aside li > div').length);
  const log = [{ step: 'открыли', rows: await count(), usersRequests: reqs.length }];
  for (let i = 0; i < 6; i++) { await page.evaluate(() => { const e = document.querySelector('[data-load-more]'); if (e) e.scrollIntoView({ block: 'end' }); }); await sleep(1500); log.push({ step: 'scroll ' + (i + 1), rows: await count(), usersRequests: reqs.length }); }
  // поиск ставит серверный запрос, а не фильтр по загруженным
  await page.type('aside input[type=search]', 'perf_user_19'); await sleep(1500);
  log.push({ step: 'поиск perf_user_19', rows: await count(), usersRequests: reqs.length });
  console.log(JSON.stringify({ opened, log, reqs }, null, 1)); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
