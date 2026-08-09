#!/bin/sh
set -eu

postgres_bin="$(pg_config --bindir)"
data_dir="${SCENESVG_TEST_DB_DIR:-/tmp/scenesvg-postgres-16-55432}"
port="${SCENESVG_TEST_DB_PORT:-55432}"
log_file="$data_dir/postgres.log"

start_database() {
  if [ ! -f "$data_dir/PG_VERSION" ]; then
    mkdir -p "$data_dir"
    "$postgres_bin/initdb" -D "$data_dir" --auth=trust --username=scenesvg --no-locale >/dev/null
  fi
  if ! "$postgres_bin/pg_ctl" -D "$data_dir" status >/dev/null 2>&1; then
    "$postgres_bin/pg_ctl" -D "$data_dir" -l "$log_file" -o "-h 127.0.0.1 -k $data_dir -p $port" start >/dev/null
  fi
  if ! "$postgres_bin/psql" -h 127.0.0.1 -p "$port" -U scenesvg -d postgres -Atc "select 1 from pg_database where datname = 'scenesvg_test'" | grep -q 1; then
    "$postgres_bin/createdb" -h 127.0.0.1 -p "$port" -U scenesvg scenesvg_test
  fi
  echo "PostgreSQL test instance ready on 127.0.0.1:$port"
}

stop_database() {
  if [ -f "$data_dir/PG_VERSION" ] && "$postgres_bin/pg_ctl" -D "$data_dir" status >/dev/null 2>&1; then
    "$postgres_bin/pg_ctl" -D "$data_dir" stop -m fast >/dev/null
  fi
  echo "PostgreSQL test instance stopped"
}

case "${1:-}" in
  up) start_database ;;
  down) stop_database ;;
  *) echo "Usage: $0 up|down" >&2; exit 2 ;;
esac
