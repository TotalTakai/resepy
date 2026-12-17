-- Explicit Data API grants.
-- Supabase projects created after May 30, 2026 no longer grant new public tables to the API roles
-- automatically, so every request from the app failed with 42501 "permission denied". Row-level
-- security still decides which rows each user can reach; these grants only open the tables to it.
-- https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically

-- Signed-in users: tables the app reads and writes (RLS policies limit rows and operations).
grant select, insert, update, delete on
  public.profiles,
  public.recipes,
  public.cookbooks,
  public.cookbook_members,
  public.cookbook_items,
  public.saved_recipes,
  public.follows,
  public.share_links,
  public.deliveries,
  public.blocks,
  public.reports,
  public.cook_logs
to authenticated;

-- Written only by the server (service role); users may read their own rows.
grant select on public.entitlements, public.ai_jobs to authenticated;

-- The library view runs with the caller's permissions (security_invoker).
grant select on public.my_library to authenticated;

-- Anonymous visitors (the resepy.com link pages) reach data only through share_preview(),
-- which is granted in 20261213000000_share_previews.sql. No table grants for anon.

-- Server-only tables stay closed (skipped if an earlier migration hasn't been run yet).
do $$ begin
  if to_regclass('public.photo_purge_queue') is not null then
    revoke all on public.photo_purge_queue from anon, authenticated;
  end if;
end $$;
