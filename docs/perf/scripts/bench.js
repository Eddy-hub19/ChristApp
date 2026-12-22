// usage: node bench.js <label>
const fs = require('fs'); const { execSync } = require('child_process');
const label = process.argv[2]; const B = 'http://localhost:3001'; const LOG = '/private/tmp/claude-501/perf/backend.log';
const RID = '00000000-0000-0000-0000-000000000001';
const strip = s => s.replace(/\x1b\[[0-9;]*m/g, '');
const pct = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function j(path, opt = {}) { const r = await fetch(B + path, opt); const t = await r.text(); return { status: r.status, size: Buffer.byteLength(t), body: t }; }
(async () => {
  const tok = JSON.parse((await j('/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf@t.io', password: 'secret12' }) })).body).access_token;
  const H = { Authorization: 'Bearer ' + tok };
  const eps = ['/auth/me', '/push/unread-summary', '/messages/room?roomId=' + RID, '/chat/history', '/friends', '/users', '/app/tab-bar', '/announcements/active', '/watch-rooms', '/push/status'];
  const out = { label, endpoints: {} };
  for (const ep of eps) {
    await j(ep, { headers: H }); await sleep(300);
    const n0 = fs.readFileSync(LOG, 'utf8').split('\n').length;
    const r = await j(ep, { headers: H }); await sleep(400);
    const lines = fs.readFileSync(LOG, 'utf8').split('\n').slice(n0 - 1).filter(l => l.includes('DbQuery'));
    const N = ep.includes('unread') || ep === '/users' ? 40 : 100; const ts = [];
    for (let i = 0; i < N; i++) { const t = performance.now(); await j(ep, { headers: H }); ts.push(performance.now() - t); }
    out.endpoints[ep.split('?')[0]] = { status: r.status, bytes: r.size, sql: lines.length, n: N, p50: +pct(ts, .5).toFixed(1), p95: +pct(ts, .95).toFixed(1), p99: +pct(ts, .99).toFixed(1) };
  }
  // concurrent burst: 20 parallel unread-summary x 5
  const t0 = performance.now(); for (let k = 0; k < 5; k++) await Promise.all(Array.from({ length: 20 }, () => j('/push/unread-summary', { headers: H }))); out.burst100_unread_ms = +(performance.now() - t0).toFixed(0);
  const lag = JSON.parse(fs.readFileSync('/private/tmp/claude-501/perf/lag.json', 'utf8')); out.eventLoopLagMs = { p50: +lag.p50.toFixed(1), p99: +lag.p99.toFixed(1), max: +lag.max.toFixed(1) }; out.rssMB = Math.round(lag.mem / 1048576);
  fs.writeFileSync(`/private/tmp/claude-501/perf/result-${label}.json`, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
})();
