-- Share links in the app (RSP-25, RSP-26).
--   * The owner of a recipe or cookbook gets one share link per item, made by share_link_for().
--     The app can no longer insert share_links rows itself, so nobody can make a link to a recipe
--     they don't own (share_preview() trusts every link row).
--   * A signed-in person who opens a recipe link can see the full recipe and save it, for as long
--     as the link stays on (PRD: "Link holder, app installed: the full recipe; can save it").
--   * Opening a cookbook link joins that cookbook as a Viewer.

-- ---------------------------------------------------------------- links are made by the server
drop policy links_insert on public.share_links;
revoke insert on public.share_links from authenticated;

-- Random, URL-safe, 16 characters (96 bits). Fits the website's [A-Za-z0-9_-]{8,64}.
create function public.new_share_code() returns text
language sql volatile set search_path = public as $$
  select left(translate(encode(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()), 'base64'), '+/=', '-_'), 16);
$$;
revoke execute on function public.new_share_code() from public, anon, authenticated;

-- Returns the caller's active link for their own recipe or cookbook, making one if needed.
create function public.share_link_for(target_type public.share_target, target_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  code text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if target_type = 'recipe' then
    if not exists (select 1 from recipes where id = target_id and owner_id = auth.uid() and deleted_at is null) then
      raise exception 'only the owner can share this recipe' using errcode = '42501';
    end if;
  else
    if not exists (select 1 from cookbooks where id = target_id and owner_id = auth.uid() and not is_favorites) then
      raise exception 'only the owner can share this cookbook' using errcode = '42501';
    end if;
  end if;

  select l.id into code from share_links l
   where l.target_type = share_link_for.target_type and l.target_id = share_link_for.target_id
     and l.owner_id = auth.uid() and l.active
   order by l.created_at limit 1;
  if code is not null then return code; end if;

  code := new_share_code();
  insert into share_links (id, target_type, target_id, owner_id) values (code, target_type, target_id, auth.uid());
  return code;
end $$;
revoke execute on function public.share_link_for(public.share_target, uuid) from public, anon;
grant execute on function public.share_link_for(public.share_target, uuid) to authenticated;

-- ---------------------------------------------------------------- opening a recipe link
-- Who opened which link. Access lasts while the link is on and the recipe isn't deleted.
create table public.link_access (
  user_id uuid not null references public.profiles (id) on delete cascade,
  link_id text not null references public.share_links (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (user_id, link_id)
);
create index link_access_recipe on public.link_access (recipe_id, user_id);
alter table public.link_access enable row level security;
create policy link_access_select on public.link_access for select to authenticated using (user_id = auth.uid());
grant select on public.link_access to authenticated;

create or replace function public.can_view_recipe(rid uuid) returns boolean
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
      or exists (
        select 1 from link_access la join share_links l on l.id = la.link_id
        where la.recipe_id = r.id and la.user_id = auth.uid()
          and l.active and l.target_type = 'recipe' and l.target_id = r.id and l.owner_id = r.owner_id
          and not is_blocked_between(r.owner_id, auth.uid())
      )
    )
  ) or exists (select 1 from recipes r where r.id = rid and r.owner_id = auth.uid()); -- owner also sees Recently deleted
$$;

-- Opens a recipe link for the signed-in caller and returns the recipe id.
-- Errors: P0002 when the link doesn't exist, is off, or the recipe is gone.
create function public.open_recipe_link(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  l share_links;
  r recipes;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into l from share_links where id = code and target_type = 'recipe';
  if not found or not l.active then raise exception 'link not found' using errcode = 'P0002'; end if;
  select * into r from recipes where id = l.target_id and deleted_at is null;
  if not found or r.owner_id <> l.owner_id or is_blocked_between(r.owner_id, auth.uid()) then
    raise exception 'link not found' using errcode = 'P0002';
  end if;
  if r.owner_id <> auth.uid() then
    insert into link_access (user_id, link_id, recipe_id) values (auth.uid(), l.id, r.id) on conflict do nothing;
    update share_links set opens = opens + 1 where id = l.id;
  end if;
  return r.id;
end $$;
revoke execute on function public.open_recipe_link(text) from public, anon;
grant execute on function public.open_recipe_link(text) to authenticated;

-- ---------------------------------------------------------------- opening a cookbook link
-- Joins the cookbook as a Viewer (PRD: "A cookbook can be shared by link the same way, as an
-- invite to join as a Viewer") and returns its id. Existing members keep their role.
create function public.join_cookbook_link(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  l share_links;
  cb cookbooks;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into l from share_links where id = code and target_type = 'cookbook';
  if not found or not l.active then raise exception 'link not found' using errcode = 'P0002'; end if;
  select * into cb from cookbooks where id = l.target_id;
  if not found or cb.owner_id <> l.owner_id or cb.is_favorites or is_blocked_between(cb.owner_id, auth.uid()) then
    raise exception 'link not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from cookbook_members where cookbook_id = cb.id and user_id = auth.uid()) then
    insert into cookbook_members (cookbook_id, user_id, role, invited_by) values (cb.id, auth.uid(), 'viewer', l.owner_id);
    update share_links set opens = opens + 1 where id = l.id;
  end if;
  return cb.id;
end $$;
revoke execute on function public.join_cookbook_link(text) from public, anon;
grant execute on function public.join_cookbook_link(text) to authenticated;
