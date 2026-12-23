// usage: node load-rooms.js <rooms> <seconds> <label>
const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const { execSync } = require('child_process'); const fs = require('fs');
const { token } = require('./tokens');
const N = +process.argv[2], SEC = +process.argv[3] || 20, label = process.argv[4] || 'x';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const pid = execSync('lsof -ti tcp:3001 -sTCP:LISTEN | head -1').toString().trim();
  const clients = []; let snaps = 0, bytes = 0, welcomes = 0; const errs = {};
  for (let i = 1; i <= N; i++) {
    const s = io('http://localhost:3001/kingdom', { transports: ['websocket'], auth: { token: token('pu' + i) }, forceNew: true });
    s.on('s', (m) => { snaps++; bytes += JSON.stringify(m).length; });
    s.on('w', () => { welcomes++; }); s.on('e', (m) => { errs[m && m.code] = (errs[m && m.code] || 0) + 1; }); s.on('connect', () => s.emit('kc', { mode: 'solo' })); clients.push(s);
  }
  await sleep(4000 + N * 40);
  const it = setInterval(() => clients.forEach((s, i) => s.emit('i', [(Date.now() / 700 + i) % 6.28, 1])), 100);
  const cpu = () => { const [u, s2] = execSync(`ps -o cputime= -p ${pid}`).toString().trim().split(':'); return 0; };
  const t0 = process.hrtime.bigint(); const c0 = execSync(`ps -o time= -p ${pid}`).toString().trim();
  snaps = 0; bytes = 0; fs.writeFileSync('/private/tmp/claude-501/perf/lag-reset', '1'); await sleep(1200);
  const samples = []; const stop = Date.now() + SEC * 1000;
  while (Date.now() < stop) { await sleep(1000); samples.push(execSync(`ps -o %cpu=,rss= -p ${pid}`).toString().trim().split(/\s+/).map(Number)); }
  const lag = JSON.parse(fs.readFileSync('/private/tmp/claude-501/perf/lag.json', 'utf8'));
  clearInterval(it);
  const out = { label, rooms: N, seconds: SEC, connected: clients.filter(c => c.connected).length, welcomes, errs, cpuAvgPct: +(samples.reduce((a, b) => a + b[0], 0) / samples.length).toFixed(1), cpuMaxPct: Math.max(...samples.map(x => x[0])), rssMB: Math.round(Math.max(...samples.map(x => x[1])) / 1024), lagP50ms: +lag.p50.toFixed(1), lagP99ms: +lag.p99.toFixed(1), lagMaxMs: +lag.max.toFixed(1), snapshotsPerSec: Math.round(snaps / SEC), kbPerSec: Math.round(bytes / 1024 / SEC) };
  console.log(JSON.stringify(out)); fs.appendFileSync('/private/tmp/claude-501/perf/load-rooms.jsonl', JSON.stringify(out) + '\n');
  clients.forEach(c => c.close()); process.exit(0);
})();
