const puppeteer = require('puppeteer-core'); const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const { token } = require('/private/tmp/claude-501/perf/tokens');
const { execSync } = require('child_process'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const PU = require('fs').readFileSync('/private/tmp/claude-501/perf/url', 'utf8').trim();
(async () => {
  const uid = execSync(`psql "${PU}" -Atc "select id from \\"User\\" where username='perfuser'"`).toString().trim();
  const room = execSync(`psql "${PU}" -Atc "select id from \\"Room\\" where title like 'dm:%' and title like '%${uid}%' and title like '%pu1%' limit 1"`).toString().trim();
  execSync(`psql "${PU}" -qc "insert into \\"RoomReadState\\"(\\"roomId\\",\\"userId\\",\\"lastReadAt\\",\\"updatedAt\\") select \\"roomId\\",\\"userId\\",now(),now() from \\"RoomMember\\" where \\"userId\\"='${uid}' on conflict (\\"roomId\\",\\"userId\\") do update set \\"lastReadAt\\"=now()"`);
  const tok = token(uid);
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 844 });
  const reqs = []; page.on('request', r => { if (r.url().includes('unread-summary')) reqs.push(Date.now()); });
  await page.evaluateOnNewDocument(t => { localStorage.setItem('christ_access_token', t); }, tok);
  await page.goto('http://localhost:3000/ru/chat', { waitUntil: 'domcontentloaded', timeout: 120000 }); await sleep(20000);
  const badge = () => page.evaluate(() => { const el = document.querySelector('[class*="unreadBadge"]'); return el ? el.textContent.trim() : null; });
  const b0 = await badge(); const r0 = reqs.length;
  // другой пользователь пишет perfuser
  const sender = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu1') } }); await new Promise(r => sender.on('connect', r)); await sleep(1500);
  const t1 = Date.now(); sender.emit('sendMessage', { roomId: room, content: 'ping realtime', type: 'TEXT', clientMessageId: 'cm-' + Date.now() });
  let b1 = b0, dt1 = null; for (let i = 0; i < 100; i++) { await sleep(100); b1 = await badge(); if (b1 !== b0) { dt1 = Date.now() - t1; break; } }
  // «прочитано на другом устройстве»: второй сокет perfuser открывает комнату
  await sleep(3500); const other = io('http://localhost:3001', { transports: ['websocket'], auth: { token: tok } }); await new Promise(r => other.on('connect', r)); await sleep(800);
  const t2 = Date.now(); other.emit('joinRoom', { roomId: room }); let b2 = b1, dt2 = null; for (let i = 0; i < 100; i++) { await sleep(100); b2 = await badge(); if (b2 !== b1) { dt2 = Date.now() - t2; break; } }
  console.log(JSON.stringify({ badgeBefore: b0, afterIncoming: b1, incomingMs: dt1, afterReadElsewhere: b2, readSyncMs: dt2, unreadRequestsTotal: reqs.length - r0 }));
  sender.close(); other.close(); await browser.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
