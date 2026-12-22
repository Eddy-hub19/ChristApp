// usage: node online-protocol-check.js  (backend на :3001, БД перф-стенда). Проверяет протокол дельт на реальном сервере
// с настоящим клиентским редьюсером apps/web/src/lib/onlineDelta.ts (транспайлится на лету).
const fs = require('fs'); const ts = require('/Users/eduardsekan/ChristApp/node_modules/typescript');
const { io } = require('/Users/eduardsekan/ChristApp/node_modules/socket.io-client'); const { token } = require('/private/tmp/claude-501/perf/tokens');
const src = fs.readFileSync('/Users/eduardsekan/ChristApp/apps/web/src/lib/onlineDelta.ts', 'utf8');
const mod = { exports: {} }; new Function('module', 'exports', ts.transpileModule(src, { compilerOptions: { module: 'CommonJS', target: 'ES2020' } }).outputText)(mod, mod.exports);
const { applySnapshot, applyDelta } = mod.exports; const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (name, cond, extra) => { res.push({ name, ok: !!cond, ...(extra ? { extra } : {}) }); console.log(cond ? 'PASS' : 'FAIL', name, extra ? JSON.stringify(extra) : ''); };
const mk = (u, deltas) => io('http://localhost:3001', { transports: ['websocket'], auth: { token: token(u), ...(deltas ? { onlineDeltas: true } : {}) }, forceNew: true, reconnection: false });
// клиент с настоящей моделью: state + drop(n) — «потерять» следующие n дельт; считает resync-запросы
function modelClient(u, deltas) {
  const c = mk(u, deltas); const m = { c, state: { ids: new Set(), seq: null }, deltas: [], snapshots: [], full: [], resyncs: 0, drop: 0 };
  c.on('globalOnlineIds', p => { m.snapshots.push(p); m.state = applySnapshot(p); });
  c.on('globalOnlineDelta', p => { m.deltas.push(p); if (m.drop > 0) { m.drop--; return; } const r = applyDelta(m.state, p); m.state = r.state; if (r.resync) { m.resyncs++; c.emit('getOnlineUsers'); } });
  return m;
}
const active = (c, a) => c.emit('presence:state', { active: a });
const sameSet = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
(async () => {
  const flipper = mk('pu2'); const flip2 = mk('pu3'); await Promise.all([flipper, flip2].map(c => new Promise(r => c.on('connect', r))));
  const legacy = modelClient('pu10', false), fresh = modelClient('pu11', true);
  await Promise.all([legacy.c, fresh.c].map(c => new Promise(r => c.on('connect', r)))); await sleep(2500);
  // 1) совместимость: старый клиент получает полный список и никогда не дельту; новый — снимок с seq
  ok('новый клиент: снимок содержит seq', typeof fresh.snapshots[0]?.seq === 'number', fresh.snapshots[0]?.seq);
  ok('старый клиент: снимок есть (seq допустим, игнорируется)', Array.isArray(legacy.snapshots[0]?.ids));
  active(flipper, true); await sleep(2800);
  ok('старый клиент получил полный список, а не дельту', legacy.deltas.length === 0 && legacy.snapshots.some(s => s.ids.includes('pu2')));
  ok('новый клиент получил дельту seq=снимок+1', fresh.deltas.length === 1 && fresh.deltas[0].seq === fresh.snapshots[0].seq + 1 && fresh.deltas[0].added.includes('pu2'));
  ok('состояние нового клиента = полный список старого', sameSet(fresh.state.ids, new Set(legacy.snapshots.at(-1).ids)));
  // 2) пропущенное событие: теряем одну дельту, следующая даёт разрыв seq -> resync -> снимок
  fresh.drop = 1; active(flip2, true); await sleep(2800);           // эту дельту клиент «не получил»
  const beforeResync = fresh.resyncs; active(flipper, false); await sleep(3200);  // разрыв -> getOnlineUsers
  ok('разрыв seq обнаружен и запрошен снимок', fresh.resyncs === beforeResync + 1, { resyncs: fresh.resyncs });
  ok('после resync состояние снова точное', sameSet(fresh.state.ids, new Set(legacy.snapshots.at(-1).ids)) && fresh.state.seq !== null, { n: fresh.state.ids.size });
  // 3) reconnect: новый сокет того же пользователя получает свежий снимок и дальше применяет дельты
  fresh.c.close(); await sleep(500);
  const again = modelClient('pu11', true); await new Promise(r => again.c.on('connect', r)); await sleep(2500);
  ok('reconnect: полный снимок с seq', again.snapshots.length >= 1 && again.state.seq !== null);
  const seqAtConnect = again.state.seq; active(flipper, true); await sleep(2800);
  ok('reconnect: следующая дельта применена (seq+1)', again.state.seq === seqAtConnect + 1 && again.state.ids.has('pu2'), { seqAtConnect, seq: again.state.seq });
  ok('reconnect: состояние = список старого клиента', sameSet(again.state.ids, new Set(legacy.snapshots.at(-1).ids)));
  // 4) дубль дельты и устаревшая дельта не портят состояние (редьюсер)
  const st = again.state; const dup = applyDelta(st, again.deltas.at(-1));
  ok('дубль дельты игнорируется', dup.state === st && !dup.resync);
  console.log(JSON.stringify({ passed: res.filter(r => r.ok).length, failed: res.filter(r => !r.ok).length }));
  [flipper, flip2, legacy.c, again.c].forEach(c => c.close()); process.exit(res.every(r => r.ok) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
