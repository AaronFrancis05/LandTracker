#!/usr/bin/env bash
# Builds a throwaway database from every migration, then runs the *_test.sql files.
# Needs Postgres with PostGIS. Connection comes from the usual PG* variables.
set -euo pipefail
cd "$(dirname "$0")"
db="landtracker_test_$$"
createdb "$db"
trap 'dropdb --if-exists --force "$db"' EXIT
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$db" "$@"; }

run -f 00_supabase_stub.sql
for migration in ../migrations/*.sql; do
    run --single-transaction -f "$migration" >/dev/null || { echo "FAILED: $migration"; exit 1; }
done
run -c "create table public.test_matrix (data jsonb)" -c "\\copy public.test_matrix from program 'tr -d \"\\n\" < check_matrix.json'"
for test in *_test.sql; do
    run --single-transaction -o /dev/null -f "$test" || { echo "FAILED: $test"; exit 1; }
    echo "passed: $test"
done
