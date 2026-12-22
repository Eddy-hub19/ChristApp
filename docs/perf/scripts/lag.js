const { monitorEventLoopDelay } = require('perf_hooks');
const h = monitorEventLoopDelay({ resolution: 10 }); h.enable();
const fs = require('fs');
setInterval(() => {
  if (fs.existsSync('/private/tmp/claude-501/perf/lag-reset')) { h.reset(); try { fs.unlinkSync('/private/tmp/claude-501/perf/lag-reset'); } catch {} }
  fs.writeFileSync('/private/tmp/claude-501/perf/lag.json', JSON.stringify({ p50: h.percentile(50)/1e6, p99: h.percentile(99)/1e6, max: h.max/1e6, mem: process.memoryUsage().rss, cpu: process.cpuUsage() }));
}, 1000).unref();
