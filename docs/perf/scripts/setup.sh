#!/bin/bash
# usage: setup.sh <distdir>   -> creates christapp_perf, seeds, leaves backend STOPPED
cd /Users/eduardsekan/ChristApp/apps/backend
URL=$(grep -E "^DATABASE_URL" .env | cut -d= -f2-); BASE="${URL%/christapp}"
psql "$BASE/postgres" -qc "DROP DATABASE IF EXISTS christapp_perf" -c "CREATE DATABASE christapp_perf"
DATABASE_URL="$BASE/christapp_perf" npx prisma migrate deploy >/dev/null 2>&1
echo "$BASE/christapp_perf" > /private/tmp/claude-501/perf/url
