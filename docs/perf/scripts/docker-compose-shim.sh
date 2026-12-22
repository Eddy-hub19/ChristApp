#!/bin/bash
# Имитация `docker compose` поверх локального временного кластера Postgres 18 (docker на этой машине нет).
# Проверяет логику скрипта и сами флаги Postgres; НЕ проверяет Docker (тома, restart policy, healthcheck-движок).
set -e
export PATH=/opt/homebrew/opt/postgresql@18/bin:$PATH
D=/private/tmp/claude-501/dbcfg; PGD=$D/data; PORT=55432
[ "$1" = compose ] && shift
while [ $# -gt 0 ]; do case "$1" in --env-file|-f) shift 2;; *) break;; esac; done
cmd=$1; shift
export PGHOST=localhost PGPORT=$PORT PGUSER=app PGDATABASE=appdb POSTGRES_USER=app POSTGRES_DB=appdb
case "$cmd" in
  config) exit 0;;
  exec) while [ "$1" != db ]; do shift; done; shift; exec "$@";;
  ps) pg_isready -p $PORT && echo "db running";;
  up)
    pg_ctl -D $PGD -m fast -w stop >/dev/null 2>&1 || true
    FLAGS=(); while IFS= read -r l; do FLAGS+=(-c "$l"); done < "$D/flags.txt"
    : > $D/pg.log
    pg_ctl -D $PGD -o "-p $PORT ${FLAGS[*]}" -l $D/pg.log start >/dev/null 2>&1 || true
    # «healthcheck»: pg_isready каждую секунду, до 20 попыток (в compose: 10 с × 10, start_period 20 с)
    for i in $(seq 1 20); do pg_isready -p $PORT -q && { echo " Container db  Healthy"; exit 0; }; sleep 1; done
    echo " Container db  Unhealthy"; tail -3 $D/pg.log >&2; exit 1;;
esac
