#!/usr/bin/env bash
# Проверка базы на локальном PostgreSQL 16: создаёт чистую базу, накатывает все миграции по порядку
# и запускает tests/test_*.sql. Каждый тест откатывает свои данные и возвращает строку "RESULT a | b | ...".
# Тест не прошёл, если в строке есть FAIL или она отличается от tests/expected/<тест>.out.
#
# Запуск: PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres bash crm/supabase/local/run-tests.sh
# Нужны заглушки расширений из local/stubs в каталоге расширений PostgreSQL (см. README).
# UPDATE_EXPECTED=1 перезаписывает эталоны (только если изменение ожидаемое).
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${TEST_DB:-aib_test}"
export PGOPTIONS='-c client_min_messages=warning'

psql -d postgres -v ON_ERROR_STOP=1 -q -c "drop database if exists $DB" -c "create database $DB"
psql -d "$DB" -v ON_ERROR_STOP=1 -q -f local/shim.sql
for f in migrations/*.sql; do
  if ! psql -d "$DB" -v ON_ERROR_STOP=1 -q -1 -f "$f" > /dev/null; then echo "Миграция не прошла: $f"; exit 1; fi
done
echo "Миграции: $(ls migrations/*.sql | wc -l) применены"
# Последняя миграция должна накатываться повторно без ошибок (на случай повторного запуска в Supabase).
last=$(ls migrations/*.sql | tail -1)
if ! psql -d "$DB" -v ON_ERROR_STOP=1 -q -1 -f "$last" > /dev/null; then echo "Повторный запуск не прошёл: $last"; exit 1; fi

fail=0
for t in tests/test_*.sql; do
  name=$(basename "$t" .sql)
  out=$(psql -d "$DB" -q -f "$t" 2>&1 || true)
  res=$(printf '%s\n' "$out" | grep -o 'RESULT .*' | head -1 | sed 's/^RESULT //' | sed 's/ | /\n/g' | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}/DATE/g' || true)
  if [ -z "$res" ]; then echo "✗ $name: нет строки RESULT"; printf '%s\n' "$out"; fail=1; continue; fi
  exp="tests/expected/$name.out"
  if [ "${UPDATE_EXPECTED:-}" = 1 ]; then printf '%s\n' "$res" > "$exp"; echo "• $name: эталон обновлён"; continue; fi
  if printf '%s\n' "$res" | grep -q '^FAIL'; then echo "✗ $name:"; printf '%s\n' "$res" | grep '^FAIL'; fail=1; fi
  if [ -f "$exp" ]; then
    if ! diff -u "$exp" <(printf '%s\n' "$res") > /tmp/"$name".diff; then echo "✗ $name отличается от эталона:"; cat /tmp/"$name".diff; fail=1;
    else echo "✓ $name: $(printf '%s\n' "$res" | wc -l) проверок совпали с эталоном"; fi
  else
    echo "✗ $name: нет эталона $exp"; fail=1
  fi
done
psql -d postgres -q -c "drop database if exists $DB"
exit $fail
