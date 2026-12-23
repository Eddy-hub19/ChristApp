// usage: node shutdown.js <rooms>  — N кооп-королівств з рухомими гравцями, SIGTERM, перевірка збереження
const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client');
const { execSync, spawnSync } = require('child_process');
const N = +process.argv[2] || 10; const PU = require('fs').readFileSync('/private/tmp/claude-501/perf/url','utf8').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const psql = q => execSync(`psql "${PU}" -At -c "${q}"`).toString().trim();
(async () => {
  const clients = [];
  for (let i = 1; i <= N; i++) {
    const tok = require('./tokens').token('pu' + i);
    const s = io('http://localhost:3001/kingdom', { transports: ['websocket'], auth: { token: tok } });
    await new Promise(res => s.on('connect', res)); s.emit('kc', { mode: 'solo' }); await new Promise(res => s.once('w', res)); clients.push(s);
  }
  const it = setInterval(() => clients.forEach((s, i) => s.emit('i', [(Date.now() / 700 + i) % 6.28, 1])), 100);
  await sleep(4000);
  const before = psql(`select count(*) from \\"KingdomRoom\\"`);
  const t0 = new Date(Date.now() - 0).toISOString();
  await sleep(200);
  const pid = execSync('lsof -ti tcp:3001 -sTCP:LISTEN | head -1').toString().trim();
  const ts = Date.now(); process.kill(+pid, 'SIGTERM');
  while (true) { try { process.kill(+pid, 0); } catch { break; } await sleep(50); if (Date.now() - ts > 40000) { console.log('NOT EXITED in 40s'); break; } }
  const exitMs = Date.now() - ts; clearInterval(it); clients.forEach(s => s.close());
  const saved = psql(`select count(*) from \\"KingdomRoom\\" where \\"updatedAt\\" > '${t0}'`);
  console.log(JSON.stringify({ rooms: clients.length, kingdomRows: +before, savedAfterSigterm: +saved, exitMs }));
  process.exit(0);
})();
