// usage: node http-cold.js <webPort> <label> [width]  -> timeline of API calls from navigation start
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const [port, label, width] = [process.argv[2], process.argv[3], +process.argv[4] || 390];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const login = await (await fetch('http://localhost:3001/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf@t.io', password: 'secret12' }) })).json();
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width, height: 844 });
  const rows = []; let t0 = 0; const sockets = [];
  page.on('websocket'.replace('websocket','requestfinished'), () => {});
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  cdp.on('Network.webSocketCreated', e => sockets.push({ url: e.url, at: Date.now() - t0 }));
  page.on('response', async r => { const u = new URL(r.url()); const rt = r.request().resourceType(); if (!['fetch','xhr'].includes(rt)) return; if (u.pathname.startsWith('/_next') || u.pathname.startsWith('/socket.io') || u.searchParams.has('_rsc')) return;
    let size = 0; try { size = (await r.buffer()).length; } catch {}
    rows.push({ at: Date.now() - t0, k: r.request().method() + ' ' + u.pathname + (u.search ? '?' + u.search.slice(1, 20) : ''), size, ms: 0 }); });
  await page.evaluateOnNewDocument(t => { localStorage.setItem('christ_access_token', t); localStorage.setItem('christapp:kingdom:news', 'seen'); }, login.access_token);
  t0 = Date.now();
  await page.goto(`http://localhost:${port}/ru/chat`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(14000);
  rows.sort((a, b) => a.at - b.at);
  const early = rows.filter(r => r.at < 4000 + 0);
  const out = { label, width, total: rows.length, sockets: sockets.filter(s => s.url.includes('socket.io')).length, bytes: rows.reduce((a, r) => a + r.size, 0), rows };
  fs.writeFileSync(`/private/tmp/claude-501/perf/cold-${label}.json`, JSON.stringify(out, null, 1));
  console.log(label, 'total', out.total, 'sockets', out.sockets, 'bytes', out.bytes);
  for (const r of rows) console.log(String(r.at).padStart(6), String(r.size).padStart(7), r.k);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
