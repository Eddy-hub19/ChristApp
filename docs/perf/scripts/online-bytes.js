// usage: node online-bytes.js <N online> <deltas 0|1> <label>
const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const { token } = require('./tokens'); const fs = require('fs');
const N = +process.argv[2], deltas = process.argv[3] === '1', label = process.argv[4]; const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const crowd = []; await Promise.all(Array.from({ length: N }, (_, i) => new Promise(res => { const c = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu' + (100 + i)) }, forceNew: true }); c.on('connect', () => { c.emit('presence:state', { active: true }); res(); }); crowd.push(c); })));
  await sleep(4000);
  const obs = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu1'), ...(deltas ? { onlineDeltas: true } : {}) }, forceNew: true });
  let bytes = 0, ev = {}; await new Promise(r => obs.on('connect', r)); await sleep(2500);
  obs.onAny((n, ...a) => { if (!/online/i.test(n)) return; const b = JSON.stringify(a).length; bytes += b; ev[n] = (ev[n] || 0) + 1; });
  // 10 циклов: один пользователь входит/выходит из сети (окно 2.5 c > 2 c троттла)
  const flip = io('http://localhost:3001', { transports: ['websocket'], auth: { token: token('pu2') }, forceNew: true }); await new Promise(r => flip.on('connect', r));
  for (let i = 0; i < 10; i++) { flip.emit('presence:state', { active: i % 2 === 0 }); await sleep(2600); }
  const out = { label, online: N, deltas, onlineEventBytes: bytes, events: ev };
  console.log(JSON.stringify(out)); fs.appendFileSync('/private/tmp/claude-501/perf/online-bytes.jsonl', JSON.stringify(out) + '\n');
  crowd.forEach(c => c.close()); obs.close(); flip.close(); process.exit(0);
})();
