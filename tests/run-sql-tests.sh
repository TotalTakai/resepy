#!/usr/bin/env bash
# Runs the migration and RLS tests against a throwaway local Postgres (16+), with stubs for
# Supabase's auth and storage schemas. Usage: PGHOST=... PGPORT=... PGUSER=postgres bash tests/run-sql-tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=resepy_rls_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/sql-stub-supabase.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d $DB -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/sql-grants.sql
psql -q -t -v ON_ERROR_STOP=1 -d $DB -f tests/rls.test.sql 2>&1 | grep -E "PASS|FAIL|ALL_RLS" | sed 's/.*NOTICE:  //'
