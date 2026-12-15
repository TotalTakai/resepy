-- Sharing rules from the legal review (December 2026), set before any sharing screen exists:
--   1. Only recipes the user wrote themselves can be public. Imports of every kind (link, photo,
--      and copies of another person's recipe) stay private or go only to people the owner chooses.
--   2. The source of a recipe is set by the server and can't be changed by the app.
--   3. Share previews of imported recipes never show the source's photo, and always carry the credit.
--   4. Cookbooks have a member cap, so a private cookbook can't become a public channel.
--   5. Recently deleted is purged daily, and the photo files of purged recipes are queued for removal.

-- ---------------------------------------------------------------- credit for copies
alter table public.recipes
  add column original_recipe_id uuid references public.recipes (id) on delete set null,
  add column source_author text check (char_length(source_author) <= 120);
comment on column public.recipes.original_recipe_id is 'For copies: the recipe this was copied from.';
comment on column public.recipes.source_author is 'Credit shown for imported recipes, e.g. the original author''s name.';

-- ---------------------------------------------------------------- 1. only self-written recipes go public
alter table public.recipes drop constraint web_imports_stay_private;
alter table public.recipes add constraint only_own_recipes_public
  check (visibility = 'private' or source_type = 'manual');

-- ---------------------------------------------------------------- 2. the source is server-set
-- The app may only create self-written recipes. Imports and copies are created by server functions,
-- which bypass this policy. The app saves with an upsert, and Postgres checks this policy against the
-- proposed row even when it becomes an update, so the app must never send the source columns
-- (saveRecipe leaves them out; they then default to 'manual' and null).
drop policy recipes_insert on public.recipes;
create policy recipes_insert on public.recipes for insert to authenticated
  with check (owner_id = auth.uid() and source_type = 'manual' and original_recipe_id is null and source_author is null);

-- Nobody signed in through the app can change where a recipe came from. The source link and site
-- of a self-written recipe stay editable (the editor has a "source link" field).
create function public.recipes_guard_source() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.source_type is distinct from old.source_type
       or new.original_recipe_id is distinct from old.original_recipe_id
       or new.source_author is distinct from old.source_author
       or (old.source_type <> 'manual' and (new.source_url is distinct from old.source_url
                                            or new.source_site is distinct from old.source_site)) then
      raise exception 'the source of a recipe can''t be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger recipes_guard_source before update on public.recipes
  for each row execute function public.recipes_guard_source();

-- Copies of your own recipe keep their source. Copies of someone else's recipe become imported
-- ('copy', unless the original was already a web or photo import) and keep the original credit.
-- SECURITY DEFINER so it can write the source fields; it checks access itself.
drop function public.duplicate_recipe(uuid, text);
create function public.duplicate_recipe(recipe_id uuid, title_suffix text default '(copy)') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  src recipes;
  author profiles;
  own boolean;
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into src from recipes where id = recipe_id and deleted_at is null;
  if not found or not can_view_recipe(src.id) then
    raise exception 'recipe not found' using errcode = 'P0002';
  end if;
  own := src.owner_id = auth.uid();
  select * into author from profiles where id = src.owner_id;
  insert into recipes (owner_id, title, description, language, cover_photo, photos, servings, prep_minutes, cook_minutes,
                       difficulty, ingredients, steps, notes, tags, visibility, source_type, source_url, source_site,
                       original_recipe_id, source_author)
  values (auth.uid(), left(src.title || ' ' || coalesce(title_suffix, ''), 200), src.description, src.language,
          src.cover_photo, src.photos, src.servings, src.prep_minutes, src.cook_minutes, src.difficulty,
          src.ingredients, src.steps, src.notes, src.tags, 'private',
          case when own or src.source_type <> 'manual' then src.source_type else 'copy' end,
          src.source_url, src.source_site,
          case when own then src.original_recipe_id else coalesce(src.original_recipe_id, src.id) end,
          case when own or src.source_author is not null then src.source_author
               when src.source_type = 'manual' then coalesce(nullif(author.display_name, ''), '@' || author.username)
          end)
  returning id into new_id;
  return new_id;
end $$;
revoke execute on function public.duplicate_recipe(uuid, text) from public, anon;
grant execute on function public.duplicate_recipe(uuid, text) to authenticated;

-- ---------------------------------------------------------------- 3. share previews
-- Same as before, except: imported recipes get no cover photo (the source's photo is the most
-- protected part), and the credit (author, site, link) is always included.
create or replace function public.share_preview(code text, count_open boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l share_links;
  r recipes;
  cb cookbooks;
  p profiles;
  items jsonb;
begin
  if code is null or char_length(code) not between 8 and 64 then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into l from share_links where id = code;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if not l.active then return jsonb_build_object('status', 'inactive', 'type', l.target_type); end if;

  if l.target_type = 'recipe' then
    select * into r from recipes where id = l.target_id and deleted_at is null;
    if not found then return jsonb_build_object('status', 'inactive', 'type', 'recipe'); end if;
    select * into p from profiles where id = r.owner_id;
    select coalesce(jsonb_agg(i), '[]') into items
      from jsonb_array_elements(r.ingredients) i where coalesce(i ->> 'kind', 'item') = 'item';
    if count_open then update share_links set opens = opens + 1 where id = code; end if;
    return jsonb_build_object(
      'status', 'ok',
      'type', 'recipe',
      'title', r.title,
      'language', r.language,
      'author', coalesce(nullif(p.display_name, ''), p.username),
      'username', p.username,
      'cover_photo', case when r.source_type = 'manual' then r.cover_photo end,
      'servings', r.servings,
      'prep_minutes', r.prep_minutes,
      'cook_minutes', r.cook_minutes,
      'ingredient_count', jsonb_array_length(items),
      'first_ingredients', (
        select coalesce(jsonb_agg(jsonb_build_object('quantity', e -> 'quantity', 'unit', e ->> 'unit', 'name', e ->> 'name') order by n), '[]')
        from jsonb_array_elements(items) with ordinality as t(e, n) where n <= 3
      ),
      'imported', r.source_type <> 'manual',
      'source_site', r.source_site,
      'source_url', r.source_url,
      'source_author', r.source_author,
      'public', r.visibility = 'public'
    );
  end if;

  select * into cb from cookbooks where id = l.target_id;
  if not found then return jsonb_build_object('status', 'inactive', 'type', 'cookbook'); end if;
  select * into p from profiles where id = cb.owner_id;
  if count_open then update share_links set opens = opens + 1 where id = code; end if;
  return jsonb_build_object(
    'status', 'ok',
    'type', 'cookbook',
    'title', cb.name,
    'author', coalesce(nullif(p.display_name, ''), p.username),
    'username', p.username,
    'cover_photo', cb.cover_photo,
    'recipe_count', (select count(*) from cookbook_items ci join recipes rr on rr.id = ci.recipe_id
                     where ci.cookbook_id = cb.id and rr.deleted_at is null),
    'public', false
  );
end $$;

-- ---------------------------------------------------------------- 4. cookbook member cap
create function public.cookbook_member_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from cookbook_members where cookbook_id = new.cookbook_id) >= 50 then
    raise exception 'a cookbook can have at most 50 members' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger cookbook_member_cap before insert on public.cookbook_members
  for each row execute function public.cookbook_member_cap();

-- ---------------------------------------------------------------- 5. purge Recently deleted
-- Every photo a recipe uses: cover, gallery and step photos (storage base paths).
create function public.recipe_photo_bases(r public.recipes) returns text[]
language sql immutable set search_path = public as $$
  select array_remove(
    array[r.cover_photo] || r.photos || coalesce(array(select s ->> 'photo' from jsonb_array_elements(r.steps) s), '{}'),
    null);
$$;

-- Photo files waiting to be removed from storage by the purge-photos server function.
-- Server only: RLS is on and there are no policies.
create table public.photo_purge_queue (
  base text primary key,
  queued_at timestamptz not null default now()
);
alter table public.photo_purge_queue enable row level security;
revoke all on public.photo_purge_queue from anon, authenticated;

-- Deletes recipes 30 days after they were deleted and queues their photos, except photos another
-- recipe still uses (copies made before December 2026 point at the original's files).
create or replace function public.purge_deleted_recipes() returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
  freed text[];
begin
  with gone as (
    delete from recipes where deleted_at < now() - interval '30 days' returning recipe_photo_bases(recipes) as b
  )
  select count(*)::int, coalesce((select array_agg(distinct x) from gone g2, unnest(g2.b) x), '{}')
    into n, freed from gone;
  insert into photo_purge_queue (base)
  select x from unnest(freed) x
  where not exists (select 1 from recipes r where x = any (recipe_photo_bases(r)))
  on conflict do nothing;
  return n;
end $$;
revoke execute on function public.purge_deleted_recipes() from public, anon, authenticated;

-- Daily schedule: purge at 03:00 UTC, then remove the queued photo files at 03:15.
-- The photo job calls the purge-photos function with two Vault secrets, project_url and
-- purge_photos_secret (see README, Supabase setup). Skipped where pg_cron isn't installed (local tests).
do $outer$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-deleted-recipes', '0 3 * * *', 'select public.purge_deleted_recipes()');
    if exists (select 1 from pg_available_extensions where name = 'pg_net') then
      create extension if not exists pg_net;
      perform cron.schedule('purge-photos', '15 3 * * *', $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/purge-photos',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'purge_photos_secret')),
          body := '{}'::jsonb)
      $job$);
    end if;
  else
    raise notice 'pg_cron not available: run public.purge_deleted_recipes() daily another way';
  end if;
end $outer$;
