-- ---------------------------------------------------------------- web previews for share links
-- resepy.com/r/<code> and resepy.com/c/<code> show a small preview to people without the app.
-- The website calls this function without signing in, so it returns only what the preview
-- needs (see the product requirements, "Share by link"), never the full recipe.
-- Photos are returned as storage paths; the website signs them with a server-side key.
-- count_open = false lets the website fetch the photo without counting a second open.
create function public.share_preview(code text, count_open boolean default true) returns jsonb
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
      'cover_photo', r.cover_photo,
      'servings', r.servings,
      'prep_minutes', r.prep_minutes,
      'cook_minutes', r.cook_minutes,
      'ingredient_count', jsonb_array_length(items),
      'first_ingredients', (
        select coalesce(jsonb_agg(jsonb_build_object('quantity', e -> 'quantity', 'unit', e ->> 'unit', 'name', e ->> 'name') order by n), '[]')
        from jsonb_array_elements(items) with ordinality as t(e, n) where n <= 3
      ),
      'source_site', r.source_site,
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

revoke execute on function public.share_preview(text, boolean) from public;
grant execute on function public.share_preview(text, boolean) to anon, authenticated;
