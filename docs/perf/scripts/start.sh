#!/bin/bash
cd /Users/eduardsekan/ChristApp/apps/backend
PU=$(cat /private/tmp/claude-501/perf/url)
pkill -f "src/main" 2>/dev/null; sleep 1
set -a; . ./.env; set +a
CORS_ORIGIN="http://localhost:3000,http://localhost:3002" DATABASE_URL="$PU" PORT=3001 DB_QUERY_LOG=1 NODE_OPTIONS="--require /private/tmp/claude-501/perf/lag.js" nohup node "$1" > /private/tmp/claude-501/perf/backend.log 2>&1 &
for i in $(seq 1 60); do curl -s -o /dev/null localhost:3001/health && break; sleep 0.5; done
