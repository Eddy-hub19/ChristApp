// usage: node reconnect.js <clients> <label> — массовое переподключение default-namespace сокетов; считает SQL в логе
const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const fs = require('fs'); const { token } = require('./tokens');
const N = +process.argv[2], label = process.argv[3]; const LOG = '/private/tmp/claude-501/perf/backend.log'; const sleep = ms => new Promise(r => setTimeout(r, ms));
const lines = () => fs.readFileSync(LOG, 'utf8').split('\n').length;
(async () => {
  const mk = i => io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu' + i) }, forceNew: true, reconnection: false });
  let cs = []; let got = 0; let ev = {}; let evBytes = 0; let tally = false;
  const connectAll = async () => { got = 0; cs = []; const t = performance.now(); await Promise.all(Array.from({ length: N }, (_, k) => new Promise(res => { const s = mk(k + 1); cs.push(s); s.on('myRooms', () => { got++; res(); }); s.onAny((n, ...a) => { if (!tally) return; ev[n] = (ev[n] || 0) + 1; try { evBytes += JSON.stringify(a).length; } catch {} }); setTimeout(res, 20000); }))); return performance.now() - t; };
  await connectAll(); await sleep(1500); cs.forEach(c => c.close()); await sleep(3000);   // прогрев: первый вход (создаёт «Поделись с Иисусом»)
  const l0 = lines(); tally = true; const ms = await connectAll(); await sleep(4000); tally = false;
  const sql = fs.readFileSync(LOG, 'utf8').split('\n').slice(l0 - 1).filter(l => l.includes('DbQuery'));
  const kinds = {}; for (const l of sql) { const k = l.replace(/\x1b\[[0-9;]*m/g, '').split(/ms /).pop().trim(); kinds[k] = (kinds[k] || 0) + 1; }
  const out = { label, clients: N, gotMyRooms: got, reconnectMs: Math.round(ms), sqlTotal: sql.length, sqlPerClient: +(sql.length / N).toFixed(1), wsEvents: Object.values(ev).reduce((a,b)=>a+b,0), wsKB: Math.round(evBytes/1024), wsEventTop: Object.entries(ev).sort((a,b)=>b[1]-a[1]).slice(0,5), top: Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 6) };
  console.log(JSON.stringify(out)); fs.appendFileSync('/private/tmp/claude-501/perf/reconnect.jsonl', JSON.stringify(out) + '\n');
  cs.forEach(c => c.close()); process.exit(0);
})();
