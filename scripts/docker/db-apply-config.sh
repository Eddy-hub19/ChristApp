#!/bin/bash
# Применяет параметры Postgres из docker-compose.prod.yml (command: shared_buffers, pg_stat_statements, ...).
# CD (.github/workflows/deploy.yml) обновляет только backend и web с --no-deps и контейнер db НЕ пересоздаёт,
# поэтому изменения `command:` у db без этого шага не вступят в силу.
# Запускать на сервере в тихое время: БД перезапускается (~10-20 с недоступности, backend переподключится сам).
#   ./scripts/docker/db-apply-config.sh            # применить
#   ./scripts/docker/db-apply-config.sh --verify   # только показать текущие значения
set -Eeuo pipefail

compose() { docker compose --env-file .env.production -f docker-compose.prod.yml "$@"; }
show() {
  compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' <<'SQL'
select name || '=' || current_setting(name) from pg_settings
where name in ('max_connections','shared_buffers','effective_cache_size','work_mem','maintenance_work_mem','shared_preload_libraries')
order by name;
SQL
}

if [ "${1:-}" = "--verify" ]; then show; exit 0; fi

compose config --quiet
mkdir -p backups
BACKUP="backups/pre-dbconfig-$(date -u +%Y%m%d-%H%M%S).dump"
echo "1/4 бэкап -> $BACKUP"
compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$BACKUP.tmp"
test -s "$BACKUP.tmp"
mv "$BACKUP.tmp" "$BACKUP"

# Если Postgres не поднялся (например, опечатка в значении параметра), БД остаётся недоступной: говорим, что делать.
trap 'echo "ОШИБКА: db не стала healthy. Данные не тронуты (том сохранён), бэкап: $BACKUP." >&2; echo "Исправьте или откатите command: у db в docker-compose.prod.yml и выполните: docker compose --env-file .env.production -f docker-compose.prod.yml up -d --no-deps --wait db" >&2' ERR
echo "2/4 пересоздание контейнера db с новыми параметрами"
compose up -d --no-deps --wait --wait-timeout 120 db

trap - ERR
echo "3/4 расширение pg_stat_statements"
compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE EXTENSION IF NOT EXISTS pg_stat_statements;"'

echo "4/4 проверка"
show
compose ps
echo "Откат: верните в docker-compose.prod.yml command: ['postgres','-c','max_connections=200'] и повторите этот скрипт."
