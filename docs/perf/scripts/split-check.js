// usage: node split-check.js <webPort> <label>   (ширина 1280 = split-режим)
const puppeteer = require('puppeteer-core'); const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const { token } = require('/private/tmp/claude-501/perf/tokens');
const [port, label] = [process.argv[2], process.argv[3]]; const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROOM = '00000000-0000-0000-0000-000000000001';
(async () => {
  const login = await (await fetch('http://localhost:3001/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf@t.io', password: 'secret12' }) })).json();
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width: +process.argv[4] || 1280, height: 900 });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  const socks = new Map(); let frames = { delta: 0, ids: 0, idsBytes: 0, deltaBytes: 0 };
  cdp.on('Network.webSocketCreated', e => { if (e.url.includes('socket.io')) socks.set(e.requestId, e.url); });
  cdp.on('Network.webSocketClosed', e => socks.delete(e.requestId));
  cdp.on('Network.webSocketFrameReceived', e => { const p = e.response.payloadData || ''; if (p.includes('"globalOnlineDelta"')) { frames.delta++; frames.deltaBytes += p.length; } if (p.includes('"globalOnlineIds"')) { frames.ids++; frames.idsBytes += p.length; } });
  await page.evaluateOnNewDocument(t => { localStorage.setItem('christ_access_token', t); localStorage.setItem('christapp:kingdom:news', 'seen'); localStorage.setItem('christapp:chatLayout', 'split'); }, login.access_token);
  await page.goto(`http://localhost:${port}/ru/chat/${ROOM}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(15000);
  const open1 = socks.size;
  const split = await page.evaluate(() => !!document.querySelector('[class*="chatSplit"]'));
  // realtime: сообщение от другого пользователя
  const other = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu7') }, forceNew: true });
  await new Promise(r => other.on('connect', r)); await sleep(2500);
  const marker = 'rt-' + Date.now(); other.emit('sendMessage', { roomId: ROOM, content: marker });
  let seen = false; for (let i = 0; i < 20 && !seen; i++) { await sleep(300); seen = await page.evaluate(m => document.body.innerText.includes(m), marker); }
  // присутствие: подключаем 6 клиентов, ждём окно 2 c, смотрим счётчик
  const readOnline = () => page.evaluate(() => { const m = document.body.innerText.match(/(\d+)\s*(?:\/|из)\s*(\d+)/); return m ? +m[1] : null; });
  const before = await readOnline();
  const crowd = []; for (let i = 20; i < 26; i++) { const c = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu' + i) }, forceNew: true }); c.on('connect', () => c.emit('presence:state', { active: true })); crowd.push(c); }
  await sleep(5000); const withCrowd = await readOnline();
  crowd.forEach(c => c.close()); await sleep(22000); const after = await readOnline();
  // переход в другую комнату внутри split: сокет не пересоздаётся
  const out = { label, splitLayout: split, socketsOpen: open1, realtimeMessage: seen, online: { before, withCrowd, after }, frames, socketsAtEnd: socks.size };
  console.log(JSON.stringify(out)); await browser.close(); other.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
