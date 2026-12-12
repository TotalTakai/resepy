-- Resepy initial schema.
-- Sharing rules live here as row-level security, so the app and the web link page enforce the same
-- permissions and a bug in app code can't leak a private recipe.
-- Solo and household use are the same model: recipes belong to a person, cookbooks hold recipes,
-- cookbook members get roles.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type public.visibility as enum ('private', 'public');
create type public.source_type as enum ('manual', 'link', 'photo');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.cookbook_role as enum ('owner', 'editor', 'viewer');
create type public.save_mode as enum ('linked', 'frozen');
create type public.delivery_status as enum ('new', 'saved', 'dismissed');
create type public.share_target as enum ('recipe', 'cookbook');
create type public.plan as enum ('free', 'premium');
create type public.ai_job_type as enum ('link_import', 'photo_import', 'translate');
create type public.ai_job_status as enum ('queued', 'running', 'succeeded', 'failed');

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[A-Za-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) <= 80),
  bio text not null default '' check (char_length(bio) <= 500),
  photo text,
  language text not null default 'en',
  units text not null default 'metric' check (units in ('metric', 'us')),
  default_visibility public.visibility not null default 'private',
  created_at timestamptz not null default now()
);
-- Usernames are unique regardless of case.
create unique index profiles_username_lower on public.profiles (lower(username));

-- ---------------------------------------------------------------- recipes
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  language text not null default 'en',
  cover_photo text,
  photos text[] not null default '{}' check (cardinality(photos) <= 10),
  servings int check (servings between 1 and 1000),
  prep_minutes int check (prep_minutes between 0 and 10000),
  cook_minutes int check (cook_minutes between 0 and 10000),
  difficulty public.difficulty,
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array'),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array'),
  notes text not null default '',
  tags text[] not null default '{}',
  visibility public.visibility not null default 'private',
  source_type public.source_type not null default 'manual',
  source_url text,
  source_site text,
  search tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Recipes imported from third-party websites can't be made public (copyright).
  constraint web_imports_stay_private check (not (source_type = 'link' and visibility = 'public'))
);
create index recipes_owner on public.recipes (owner_id) where deleted_at is null;
create index recipes_public on public.recipes (created_at desc) where visibility = 'public' and deleted_at is null;
create index recipes_search on public.recipes using gin (search);

-- Full-text index over title, ingredient names, tags and notes ('simple' config works for any language).
create function public.recipes_search_update() returns trigger language plpgsql as $$
begin
  new.search :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce((
      select string_agg(i ->> 'name', ' ') from jsonb_array_elements(new.ingredients) i
    ), '')), 'B') ||
    setweight(to_tsvector('simple', array_to_string(new.tags, ' ')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.notes, '') || ' ' || coalesce(new.description, '')), 'C');
  new.updated_at := now();
  return new;
end $$;
create trigger recipes_search before insert or update on public.recipes
  for each row execute function public.recipes_search_update();

-- ---------------------------------------------------------------- cookbooks
create table public.cookbooks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  cover_photo text,
  is_favorites boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_favorites_per_owner on public.cookbooks (owner_id) where is_favorites;

create table public.cookbook_members (
  cookbook_id uuid not null references public.cookbooks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.cookbook_role not null,
  invited_by uuid references public.profiles (id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (cookbook_id, user_id)
);
create index cookbook_members_user on public.cookbook_members (user_id);

create table public.cookbook_items (
  cookbook_id uuid not null references public.cookbooks (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  position double precision not null default 0,
  added_at timestamptz not null default now(),
  primary key (cookbook_id, recipe_id)
);
create index cookbook_items_recipe on public.cookbook_items (recipe_id);

-- ---------------------------------------------------------------- saves, follows, sharing
create table public.saved_recipes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  mode public.save_mode not null default 'linked',
  frozen_copy_id uuid references public.recipes (id) on delete set null,
  saved_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index saved_recipes_recipe on public.saved_recipes (recipe_id);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed on public.follows (followed_id);

create table public.share_links (
  id text primary key check (char_length(id) >= 8), -- random short code, unguessable
  target_type public.share_target not null,
  target_id uuid not null,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  active boolean not null default true,
  opens int not null default 0,
  created_at timestamptz not null default now()
);
create index share_links_target on public.share_links (target_type, target_id);

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid references public.recipes (id) on delete cascade,
  cookbook_id uuid references public.cookbooks (id) on delete cascade,
  message text check (char_length(message) <= 500),
  status public.delivery_status not null default 'new',
  created_at timestamptz not null default now(),
  check ((recipe_id is null) <> (cookbook_id is null))
);
create index deliveries_receiver on public.deliveries (receiver_id, created_at desc);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_user_id uuid references public.profiles (id) on delete cascade,
  target_recipe_id uuid references public.recipes (id) on delete cascade,
  reason text not null check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(),
  check (target_user_id is not null or target_recipe_id is not null)
);

-- ---------------------------------------------------------------- premium, AI, cooking
create table public.entitlements (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan public.plan not null default 'free',
  period_end timestamptz,
  store text,
  original_transaction_id text,
  updated_at timestamptz not null default now()
);

create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.ai_job_type not null,
  status public.ai_job_status not null default 'queued',
  input jsonb not null default '{}',
  result jsonb,
  tokens_used int not null default 0,
  created_at timestamptz not null default now()
);
create index ai_jobs_user_month on public.ai_jobs (user_id, created_at desc);

create table public.cook_logs (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  cooked_at timestamptz not null default now(),
  primary key (user_id, recipe_id, cooked_at)
);

-- ---------------------------------------------------------------- permission helpers
-- SECURITY DEFINER so policies can consult membership without recursive RLS.

create function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

create function public.cookbook_role_of(cb uuid, uid uuid) returns public.cookbook_role
language sql stable security definer set search_path = public as $$
  select role from cookbook_members where cookbook_id = cb and user_id = uid;
$$;

create function public.can_view_recipe(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from recipes r
    where r.id = rid and r.deleted_at is null and (
      r.owner_id = auth.uid()
      or (r.visibility = 'public' and not is_blocked_between(r.owner_id, auth.uid()))
      or exists (
        select 1 from cookbook_items ci join cookbook_members m on m.cookbook_id = ci.cookbook_id
        where ci.recipe_id = r.id and m.user_id = auth.uid()
      )
    )
  ) or exists (select 1 from recipes r where r.id = rid and r.owner_id = auth.uid()); -- owner also sees Recently deleted
$$;

create function public.can_edit_recipe(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from recipes r
    where r.id = rid and (
      r.owner_id = auth.uid()
      or exists (
        select 1 from cookbook_items ci join cookbook_members m on m.cookbook_id = ci.cookbook_id
        where ci.recipe_id = r.id and m.user_id = auth.uid() and m.role in ('owner', 'editor')
      )
    )
  );
$$;

-- Cookbook editors may edit content but never owner or visibility.
create function public.recipes_guard_owner_fields() returns trigger language plpgsql as $$
begin
  if auth.uid() is distinct from old.owner_id then
    if new.owner_id is distinct from old.owner_id or new.visibility is distinct from old.visibility
       or new.deleted_at is distinct from old.deleted_at then
      raise exception 'only the owner can change owner, visibility or delete a recipe' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger recipes_guard before update on public.recipes
  for each row execute function public.recipes_guard_owner_fields();

-- ---------------------------------------------------------------- new user setup
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cb uuid;
begin
  insert into profiles (id, display_name, language)
  values (
    new.id,
    nullif(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), ''),
    coalesce(new.raw_user_meta_data ->> 'language', 'en')
  );
  -- The cookbook trigger below adds the owner membership.
  insert into cookbooks (owner_id, name, is_favorites) values (new.id, 'Favorites', true) returning id into cb;
  insert into entitlements (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The creator of any cookbook is its owner member.
create function public.handle_new_cookbook() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into cookbook_members (cookbook_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;
create trigger on_cookbook_created after insert on public.cookbooks
  for each row execute function public.handle_new_cookbook();

-- ---------------------------------------------------------------- row-level security
alter table public.profiles enable row level security;
alter table public.recipes enable row level security;
alter table public.cookbooks enable row level security;
alter table public.cookbook_members enable row level security;
alter table public.cookbook_items enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.follows enable row level security;
alter table public.share_links enable row level security;
alter table public.deliveries enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.entitlements enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.cook_logs enable row level security;

-- profiles: any signed-in user can see profiles except across a block; only you edit yours.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or not public.is_blocked_between(id, auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- recipes
-- owner_id is checked inline too: a row inserted in the same statement (insert … returning)
-- isn't visible yet to the helper function's snapshot.
create policy recipes_select on public.recipes for select to authenticated
  using (owner_id = auth.uid() or public.can_view_recipe(id));
create policy recipes_insert on public.recipes for insert to authenticated
  with check (owner_id = auth.uid());
create policy recipes_update on public.recipes for update to authenticated
  using (owner_id = auth.uid() or public.can_edit_recipe(id))
  with check (owner_id = auth.uid() or public.can_edit_recipe(id));
create policy recipes_delete on public.recipes for delete to authenticated
  using (owner_id = auth.uid());

-- cookbooks: members see; owner edits.
create policy cookbooks_select on public.cookbooks for select to authenticated
  using (owner_id = auth.uid() or public.cookbook_role_of(id, auth.uid()) is not null);
create policy cookbooks_insert on public.cookbooks for insert to authenticated
  with check (owner_id = auth.uid() and not is_favorites);
create policy cookbooks_update on public.cookbooks for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy cookbooks_delete on public.cookbooks for delete to authenticated
  using (owner_id = auth.uid() and not is_favorites);

-- members: members see each other; the cookbook owner invites and removes; anyone may leave.
create policy members_select on public.cookbook_members for select to authenticated
  using (public.cookbook_role_of(cookbook_id, auth.uid()) is not null);
create policy members_insert on public.cookbook_members for insert to authenticated
  with check (public.cookbook_role_of(cookbook_id, auth.uid()) = 'owner' and role <> 'owner');
create policy members_update on public.cookbook_members for update to authenticated
  using (public.cookbook_role_of(cookbook_id, auth.uid()) = 'owner' and role <> 'owner')
  with check (role <> 'owner');
create policy members_delete on public.cookbook_members for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid() or public.cookbook_role_of(cookbook_id, auth.uid()) = 'owner'));

-- items: members see; owners/editors add and remove recipes they can view.
create policy items_select on public.cookbook_items for select to authenticated
  using (public.cookbook_role_of(cookbook_id, auth.uid()) is not null);
create policy items_insert on public.cookbook_items for insert to authenticated
  with check (public.cookbook_role_of(cookbook_id, auth.uid()) in ('owner', 'editor') and public.can_view_recipe(recipe_id) and added_by = auth.uid());
create policy items_update on public.cookbook_items for update to authenticated
  using (public.cookbook_role_of(cookbook_id, auth.uid()) in ('owner', 'editor'));
create policy items_delete on public.cookbook_items for delete to authenticated
  using (public.cookbook_role_of(cookbook_id, auth.uid()) in ('owner', 'editor'));

-- saved recipes: your own only, and only recipes you can see.
create policy saved_select on public.saved_recipes for select to authenticated using (user_id = auth.uid());
create policy saved_insert on public.saved_recipes for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_recipe(recipe_id));
create policy saved_delete on public.saved_recipes for delete to authenticated using (user_id = auth.uid());

-- follows
create policy follows_select on public.follows for select to authenticated using (true);
create policy follows_insert on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked_between(follower_id, followed_id));
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

-- share links: owners manage theirs. Link resolution for others goes through resolve_share_link().
create policy links_select on public.share_links for select to authenticated using (owner_id = auth.uid());
create policy links_insert on public.share_links for insert to authenticated with check (owner_id = auth.uid());
create policy links_update on public.share_links for update to authenticated using (owner_id = auth.uid());

-- deliveries: sender and receiver see; send only to people who haven't blocked you.
create policy deliveries_select on public.deliveries for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy deliveries_insert on public.deliveries for insert to authenticated
  with check (
    sender_id = auth.uid()
    and not public.is_blocked_between(sender_id, receiver_id)
    and (recipe_id is null or public.can_view_recipe(recipe_id))
  );
create policy deliveries_update on public.deliveries for update to authenticated using (receiver_id = auth.uid());

-- blocks and reports: your own only.
create policy blocks_all on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());

-- entitlements and AI jobs: read-only for users; written by the server (service role) only.
create policy entitlements_select on public.entitlements for select to authenticated using (user_id = auth.uid());
create policy ai_jobs_select on public.ai_jobs for select to authenticated using (user_id = auth.uid());

-- cook logs
create policy cook_logs_select on public.cook_logs for select to authenticated using (user_id = auth.uid());
create policy cook_logs_insert on public.cook_logs for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_recipe(recipe_id));

-- ---------------------------------------------------------------- library view
-- Everything the user owns, saved, or can reach through a cookbook they belong to.
create view public.my_library with (security_invoker = true) as
select r.*,
  (select max(cl.cooked_at) from public.cook_logs cl where cl.recipe_id = r.id and cl.user_id = auth.uid()) as last_cooked_at
from public.recipes r
where r.deleted_at is null and (
  r.owner_id = auth.uid()
  or exists (select 1 from public.saved_recipes s where s.recipe_id = r.id and s.user_id = auth.uid())
  or exists (
    select 1 from public.cookbook_items ci join public.cookbook_members m on m.cookbook_id = ci.cookbook_id
    where ci.recipe_id = r.id and m.user_id = auth.uid()
  )
);

-- ---------------------------------------------------------------- functions
-- Copies a recipe the caller can see into a new private recipe they own.
create function public.duplicate_recipe(recipe_id uuid, title_suffix text default '(copy)') returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  src recipes;
  new_id uuid;
begin
  select * into src from recipes where id = recipe_id and deleted_at is null;
  if not found then raise exception 'recipe not found' using errcode = 'P0002'; end if;
  insert into recipes (owner_id, title, description, language, cover_photo, photos, servings, prep_minutes, cook_minutes,
                       difficulty, ingredients, steps, notes, tags, visibility, source_type, source_url, source_site)
  values (auth.uid(), left(src.title || ' ' || title_suffix, 200), src.description, src.language, src.cover_photo, src.photos,
          src.servings, src.prep_minutes, src.cook_minutes, src.difficulty, src.ingredients, src.steps, src.notes, src.tags,
          'private', src.source_type, src.source_url, src.source_site)
  returning id into new_id;
  return new_id;
end $$;

-- Recently deleted: recipes are purged 30 days after deletion. Schedule with pg_cron:
--   select cron.schedule('purge-deleted-recipes', '0 3 * * *', 'select public.purge_deleted_recipes()');
-- Photo files are removed by the purge-photos Edge Function (storage can't be cleaned from SQL).
create function public.purge_deleted_recipes() returns int
language sql security definer set search_path = public as $$
  with gone as (delete from recipes where deleted_at < now() - interval '30 days' returning 1)
  select count(*)::int from gone;
$$;
revoke execute on function public.purge_deleted_recipes() from public, anon, authenticated;

-- ---------------------------------------------------------------- photo storage
-- Private bucket. Files live under <owner uid>/<recipe id>/<photo id>_<size>.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-photos', 'recipe-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- A photo is readable by anyone who can view a recipe that uses it.
create function public.can_view_photo(object_name text) returns boolean
language sql stable security definer set search_path = public as $$
  with base as (select regexp_replace(object_name, '_(300|800|1600)\.jpg$', '') as b)
  select exists (
    select 1 from recipes r, base
    where (r.cover_photo = base.b or base.b = any (r.photos)
           or exists (select 1 from jsonb_array_elements(r.steps) s where s ->> 'photo' = base.b))
      and public.can_view_recipe(r.id)
  );
$$;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'recipe-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.can_view_photo(name)));
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-photos' and (storage.foldername(name))[1] = auth.uid()::text);
