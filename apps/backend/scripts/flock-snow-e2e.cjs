// Сквозная проверка «Снежков» в настоящих Chrome (2 браузера + 2 скриптовых игрока + боты): бросок (тач/мышь/F/W), скины у всех клиентов,
// подсказки онбординга над кнопкой. Только ЛОКАЛЬНЫЙ стенд (backend :3101, next :3102, БД localhost). Не входит в обычный прогон тестов.
// BENCH_DB=postgresql://postgres@127.0.0.1:55432/christ node scripts/flock-snow-e2e.cjs [--attempts 12] [--hint 1] [--gpu 0] [--throttle 4]
/* eslint-disable */
const rq = require;
const { Client } = rq('pg'); const jwt = rq('jsonwebtoken'); const WS = rq('ws'); const { io } = rq('socket.io-client');
const { spawn } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const HINT = arg('hint', '0') === '1', ATT = Number(arg('attempts', 24)), THR = Number(arg('throttle', 1)), GPU = arg('gpu', '1') === '1';
const DB = process.env.BENCH_DB; if (!DB || !['127.0.0.1', 'localhost'].includes(new URL(DB).hostname)) throw new Error('local db only');
const FRONT = 'http://127.0.0.1:3102', BASE = 'http://127.0.0.1:3101', SECRET = 'load-test-secret';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const FESTIVE = [69, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81];
const kids = [], socks = [];
async function launch(profile, token, skin, teamIdx) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const c = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-'))}`, '--no-first-run', '--mute-audio', ...(GPU ? [] : ['--disable-gpu'])], { stdio: 'ignore' }); kids.push(c);
  let t; for (let i = 0; i < 40; i++) { try { t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(); break; } catch { await sleep(300); } }
  const ws = new WS(t.webSocketDebuggerUrl); await new Promise(r => ws.on('open', r));
  let n = 0; const pend = new Map(); const sentFrames = []; let recv = { s: 0, cm: 0, other: 0 };
  ws.on('message', raw => { const m = JSON.parse(String(raw));
    if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    if (m.method === 'Network.webSocketFrameSent') sentFrames.push(m.params.response.payloadData);
    if (m.method === 'Network.webSocketFrameReceived') { const d = m.params.response.payloadData || ''; if (m.params.response.opcode === 2) recv.s++; else if (/\/flock,\["cm"/.test(d)) recv.cm++; else if (/\/flock,\["sbs"/.test(d)) recv.sbs = (recv.sbs||0)+1; }
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const id = ++n; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const ev = (e) => send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }).then(r => r.result?.value);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: profile.w, height: profile.h, deviceScaleFactor: profile.dsf, mobile: profile.mobile });
  if (profile.mobile) { await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' }); }
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('christ_access_token', ${JSON.stringify(token.t)}); localStorage.setItem('christapp:flock:whatsNew:${token.id}', '999'); localStorage.setItem('christapp:flock:castles:skin', '${skin}'); localStorage.setItem('christapp:snow','0'); localStorage.setItem('christapp:appWhatsNew:seen','99999'); } catch (e) {}
    window.__own = new Set(); window.__any = new Set(); window.__pids = new Set(); setInterval(() => { const m = window.__flockModel; if (!m) return; for (const [id, s] of m.snowShots) { window.__any.add(id); window.__pids.add(s.pid + '/' + m.cfg.pid); if (s.pid === m.cfg.pid) window.__own.add(id); } }, 20);` });
  return { send, ev, sentFrames, recv, profile, teamIdx, skin, setThrottle: (r) => send('Emulation.setCPUThrottlingRate', { rate: r }) };
}
async function enter(b) {
  await b.send('Page.navigate', { url: `${FRONT}/ru/games/flock?flockDebug=1&fps=1` });
  const wait = async (js, tries = 120) => { for (let i = 0; i < tries; i++) { if (await b.ev(`(() => { ${js} })()`)) return true; await sleep(500); } return false; };
  const ok = [];
  ok.push(await wait(`const x = document.querySelector('button[aria-label="Режимы"]'); if (!x || x.disabled) return false; x.click(); return true;`));
  ok.push(await wait(`const x = [...document.querySelectorAll('[data-testid="flock-modes"] button')].find(x => x.textContent.includes('Снежки') && !x.disabled); if (!x) return false; x.click(); return true;`));
  ok.push(await wait(`const s = document.querySelector('[data-testid="flock-snow-lobby"]'); if (!s) return false; const t = [...s.querySelectorAll('button[aria-pressed]:not([disabled])')][${b.teamIdx}]; if (!t) return false; if (t.getAttribute('aria-pressed') !== 'true') t.click(); return true;`));
  await sleep(600);
  ok.push(await wait(`const s = document.querySelector('[data-testid="flock-snow-lobby"]'); if (!s) return false; const bs = [...s.querySelectorAll('button')].filter(x => x.textContent.trim() === 'Играть' && !x.disabled); const x = bs[bs.length - 1]; if (!x) return false; x.click(); return true;`));
  b.ui = ok;
}
const key = (b, code, down) => b.send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: code === 'KeyW' ? 'w' : 'f', windowsVirtualKeyCode: code === 'KeyW' ? 87 : 70 });
async function btnCenter(b) { return b.ev(`(() => { const x = document.querySelector('button[aria-label="Бросить"]'); if (!x) return null; const r = x.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const top = document.elementFromPoint(cx, cy); return { x: cx, y: cy, onTop: top === x || x.contains(top), cover: top ? (top.tagName + '.' + String(top.className).slice(0, 40)) : null }; })()`); }
async function throwOnce(b, method) {
  const before = await b.ev('window.__own.size'); const sentBefore = b.sentFrames.filter(f => /\["sb"\]/.test(f)).length;
  const bc = await btnCenter(b);
  if (method === 'key-F') { await key(b, 'KeyF', true); await key(b, 'KeyF', false); }
  else if (method === 'key-W') { await key(b, 'KeyW', true); await sleep(60); await key(b, 'KeyW', false); }
  else if (method === 'tap') { if (!bc) return { ok: false, why: 'no button', sent: false }; await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bc.x, y: bc.y }] }); await sleep(50); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else { if (!bc) return { ok: false, why: 'no button', sent: false }; await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: bc.x, y: bc.y, button: 'left', clickCount: 1 }); await sleep(40); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: bc.x, y: bc.y, button: 'left', clickCount: 1 }); }
  await sleep(900);
  const after = await b.ev('window.__own.size'); const sent = b.sentFrames.filter(f => /\["sb"\]/.test(f)).length > sentBefore;
  return { ok: after > before, sent, onTop: bc?.onTop, cover: bc?.cover };
}
(async () => {
  const db = new Client({ connectionString: DB.replace(/\?schema=.*$/, '') }); await db.connect();
  const users = [];
  for (let i = 0; i < 4; i++) { const id = (await db.query('SELECT id FROM "User" WHERE username=$1', [`bench${i}`])).rows[0]?.id; if (!id) throw new Error('seed bench users'); await db.query(`INSERT INTO "OnboardingState"("userId",kind,"welcomeDoneAt","skippedAt","tourDoneAt","updatedAt") VALUES ($1,'legacy',now(),now(),now(),now()) ON CONFLICT DO NOTHING`, [id]); await db.query(HINT ? `UPDATE "OnboardingState" SET kind='new', "skippedAt"=NULL, "hintsSeen"='{}', "welcomeDoneAt"=now(), "tourDoneAt"=now() WHERE "userId"=$1` : `UPDATE "OnboardingState" SET kind='legacy', "skippedAt"=now() WHERE "userId"=$1`, [id]); users.push({ id, t: jwt.sign({ sub: id }, SECRET, { expiresIn: '1d' }) }); }
  const nick = (await db.query('SELECT id, nickname FROM "User" WHERE username like \'bench%\'')).rows; await db.end();
  const expectSkin = { [users[0].id]: 71, [users[1].id]: 72, [users[2].id]: 73, [users[3].id]: 74 };
  const scripted = (u, team, skin) => { const s = io(`${BASE}/flock`, { auth: { token: u.t }, transports: ['websocket'], forceNew: true }); socks.push(s); s.once('connect', () => s.emit('j', { skin, mode: 'snow', team, v: 2 })); s.on('d', () => setTimeout(() => s.emit('j', { skin, mode: 'snow', team, v: 2 }), 2500)); };
  const A = await launch({ w: 390, h: 844, dsf: 3, mobile: true }, users[0], 71, 0);
  const B = await launch({ w: 1440, h: 900, dsf: 2, mobile: false }, users[1], 72, 1);
  await enter(A); await sleep(500); await enter(B); await sleep(500);
  scripted(users[2], 1, 73); await sleep(500); scripted(users[3], 2, 74);
  console.error('ui A', A.ui, 'ui B', B.ui);
  for (const b of [A, B]) { let ok = false; for (let i = 0; i < 90 && !ok; i++) { ok = await b.ev('(() => { const m = window.__flockModel; return !!(m && m.castle && m.castle.ph === 2); })()'); if (!ok) await sleep(500); } b.playing = ok; }
  console.error('playing A', A.playing, 'B', B.playing);
  for (const b of [A, B]) await b.setThrottle(THR);
  await sleep(2000);
  if (HINT) for (const b of [A, B]) { await b.ev(`window.dispatchEvent(new CustomEvent('christapp:onboarding:hint', { detail: { id: 'flock.mode.snow', force: true } })); 1`); }
  await sleep(3000);
  const report = {};
  if (HINT) report.hintDbg = { A: await A.ev(`(() => { const c = [...document.querySelectorAll('[role=region]')].map(e => { const r = e.getBoundingClientRect(); return [e.className.slice(0,30), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), getComputedStyle(e).pointerEvents]; }); const b = document.querySelector('button[aria-label="Бросить"]'); const r = b && b.getBoundingClientRect(); return { cards: c, btn: r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; })()`) };
  for (const [name, b, methods] of [['A phone/touch', A, ['tap', 'mouse']], ['B pc/mouse+keys', B, ['mouse', 'key-F', 'key-W']]]) {
    const res = { attempts: 0, ok: 0, sent: 0, bad: [], covered: 0 };
    for (let i = 0; i < ATT; i++) {
      const alive = await b.ev('(() => { const m = window.__flockModel; return !!(m && m.castle && m.castle.ph === 2 && m.ownCells().length > 0); })()');
      if (!alive) { await sleep(1500); i--; if (res.bad.length > 40) break; res.bad.push('wait-respawn'); continue; }
      const method = methods[i % methods.length]; const r = await throwOnce(b, method); res.attempts++;
      if (r.ok) res.ok++; else res.bad.push(`${method}:${r.why || (r.sent ? 'sent-no-shot' : 'not-sent')}${r.onTop === false ? ' COVERED by ' + r.cover : ''}`);
      if (r.sent) res.sent++;
    }
    report[name] = res;
  }
  // скины: что видит КАЖДЫЙ клиент у каждого игрока/бота
  const dump = async (b) => b.ev(`(() => { const m = window.__flockModel; const pids = new Set([...m.cells.values()].map(c => c.pid)); const rows = []; for (const pid of pids) { const p = m.players.get(pid); rows.push({ pid, name: p ? p.name : null, skin: p ? p.skin : null, bot: p ? p.bot : null, team: m.teams.get(pid) ?? null }); } return { self: m.cfg.pid, rows }; })()`);
  const da = await dump(A), db2 = await dump(B);
  const bySkinA = Object.fromEntries(da.rows.map(r => [r.pid, r.skin])), bySkinB = Object.fromEntries(db2.rows.map(r => [r.pid, r.skin]));
  const common = Object.keys(bySkinA).filter(k => k in bySkinB);
  const missing = [...da.rows, ...db2.rows].filter(r => r.skin == null).length;
  const mismatch = common.filter(k => bySkinA[k] !== bySkinB[k]);
  const humans = [...da.rows, ...db2.rows].filter(r => r.bot === false);
  report.skins = { visibleA: da.rows.length, visibleB: db2.rows.length, withoutMetaOrSkin: missing, mismatchBetweenClients: mismatch.length, humansSeen: humans.map(h => `${h.name}:${h.skin}`), bots: da.rows.filter(r => r.bot).map(r => r.skin) };
  report.skins.humanSkinWrong = humans.filter(h => { const u = nick.find(n => n.nickname === h.name); return u && expectSkin[u.id] !== undefined && expectSkin[u.id] !== h.skin; }).length;
  report.net = { A: A.recv, B: B.recv }; report.dbg = { A: await A.ev('[window.__any.size, [...window.__pids].join(",")]'), B: await B.ev('[window.__any.size, [...window.__pids].join(",")]') };
  console.log(JSON.stringify(report, null, 1));
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { for (const s of socks) s.disconnect(); for (const k of kids) k.kill(); setTimeout(() => process.exit(), 300); });
