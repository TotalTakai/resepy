-- Mirrors what Supabase does outside migrations. Since May 30, 2026 new projects grant nothing on
-- new public tables, so the migrations must grant tables themselves (see 20261217000000_table_grants.sql).
grant all on storage.objects to authenticated;
