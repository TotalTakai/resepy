\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(u uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false); $$;
create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if ok then raise notice 'PASS %', label; else raise exception 'FAIL %', label; end if; end $$;

insert into auth.users (id, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', '{"full_name":"Alice"}'),
 ('00000000-0000-0000-0000-00000000000b', '{}'),
 ('00000000-0000-0000-0000-00000000000c', '{}');
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''

select pg_temp.check((select count(*) from profiles) = 3, 'signup creates profiles');
select pg_temp.check((select display_name from profiles where id = :A) = 'Alice', 'display name from metadata');
select pg_temp.check((select count(*) from cookbooks where is_favorites) = 3, 'favorites cookbook per user');
select pg_temp.check((select count(*) from cookbook_members where role = 'owner') = 3, 'owner membership created once');
select pg_temp.check((select count(*) from entitlements) = 3, 'free entitlement created');

set role authenticated;

-- Alice creates a private recipe
select pg_temp.as_user(:A);
insert into recipes (id, owner_id, title, ingredients, cover_photo) values
 ('10000000-0000-0000-0000-000000000001', :A, 'Lemon garlic pasta', '[{"name":"spaghetti"},{"name":"garlic"}]', '00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/p1');
select pg_temp.check((select count(*) from my_library) = 1, 'owner sees recipe in library');
select pg_temp.check((select search @@ to_tsquery('simple','garlic') from recipes where id = '10000000-0000-0000-0000-000000000001'), 'search indexes ingredient names');
update profiles set username = 'alice' where id = :A;

-- Bob cannot see it, cannot forge ownership, cannot edit
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from recipes) = 0, 'private recipe hidden from others');
select pg_temp.check((select count(*) from my_library) = 0, 'not in other library');
do $$ begin
  insert into recipes (owner_id, title) values ('00000000-0000-0000-0000-00000000000a', 'forged');
  raise exception 'FAIL forged insert allowed';
exception when insufficient_privilege then raise notice 'PASS cannot insert as someone else'; end $$;
update recipes set title = 'hacked' where id = '10000000-0000-0000-0000-000000000001';
update profiles set username = 'hacker' where id = '00000000-0000-0000-0000-00000000000a';
reset role; select pg_temp.check((select title from recipes where id = '10000000-0000-0000-0000-000000000001') = 'Lemon garlic pasta', 'others cannot edit');
select pg_temp.check((select username from profiles where id = :A) = 'alice', 'others cannot edit profile'); set role authenticated;
select pg_temp.check(not public.can_view_photo('00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/p1_800.jpg'), 'private photo hidden');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('recipe-photos', '00000000-0000-0000-0000-00000000000a/x/evil_800.jpg');
  raise exception 'FAIL upload into other folder allowed';
exception when insufficient_privilege then raise notice 'PASS cannot upload into another user folder'; end $$;

-- Alice shares a cookbook: Bob editor, Carol viewer
select pg_temp.as_user(:A);
insert into cookbooks (id, owner_id, name) values ('20000000-0000-0000-0000-000000000001', :A, 'Family dinners');
insert into cookbook_members (cookbook_id, user_id, role, invited_by) values
 ('20000000-0000-0000-0000-000000000001', :B, 'editor', :A),
 ('20000000-0000-0000-0000-000000000001', :C, 'viewer', :A);
insert into cookbook_items (cookbook_id, recipe_id, added_by) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', :A);

select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from my_library) = 1, 'editor sees shared recipe in library');
select pg_temp.check(public.can_view_photo('00000000-0000-0000-0000-00000000000a/10000000-0000-0000-0000-000000000001/p1_800.jpg'), 'member can read shared photo');
update recipes set title = 'Lemon garlic pasta (less salt)' where id = '10000000-0000-0000-0000-000000000001';
do $$ begin
  update recipes set visibility = 'public' where id = '10000000-0000-0000-0000-000000000001';
  raise exception 'FAIL editor changed visibility';
exception when insufficient_privilege then raise notice 'PASS editor cannot change visibility'; end $$;
do $$ begin
  insert into cookbook_members (cookbook_id, user_id, role) values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'owner');
  raise exception 'FAIL editor promoted self';
exception when insufficient_privilege or unique_violation then raise notice 'PASS editor cannot become owner'; end $$;

select pg_temp.as_user(:C);
select pg_temp.check((select title from recipes where id = '10000000-0000-0000-0000-000000000001') = 'Lemon garlic pasta (less salt)', 'editor edit saved; viewer sees it');
update recipes set title = 'viewer edit' where id = '10000000-0000-0000-0000-000000000001';
select pg_temp.check((select title from recipes where id = '10000000-0000-0000-0000-000000000001') <> 'viewer edit', 'viewer cannot edit');
delete from cookbook_members where cookbook_id = '20000000-0000-0000-0000-000000000001' and user_id = :C;
select pg_temp.check((select count(*) from recipes) = 0, 'viewer who left loses access');

-- Public recipes, blocking, web-import rule
select pg_temp.as_user(:A);
insert into recipes (id, owner_id, title, visibility) values ('10000000-0000-0000-0000-000000000002', :A, 'Shakshuka', 'public');
do $$ begin
  insert into recipes (owner_id, title, visibility, source_type) values ('00000000-0000-0000-0000-00000000000a', 'Blog copy', 'public', 'link');
  raise exception 'FAIL web import made public';
exception when check_violation or insufficient_privilege then raise notice 'PASS web imports cannot be public'; end $$;
do $$ begin
  insert into recipes (owner_id, title, source_type) values ('00000000-0000-0000-0000-00000000000a', 'Fake import', 'photo');
  raise exception 'FAIL app created an import';
exception when insufficient_privilege then raise notice 'PASS app can only create self-written recipes'; end $$;
-- Imports are created by the server (here: as the database owner)
reset role;
insert into recipes (id, owner_id, title, source_type, source_url, source_site) values
 ('10000000-0000-0000-0000-000000000003', :A, 'Blog lasagna', 'link', 'https://blog.example/lasagna', 'blog.example'),
 ('10000000-0000-0000-0000-000000000004', :A, 'Cookbook scan', 'photo', null, null);
set role authenticated;
select pg_temp.as_user(:A);
do $$ begin
  update recipes set visibility = 'public' where id = '10000000-0000-0000-0000-000000000004';
  raise exception 'FAIL photo import made public';
exception when check_violation then raise notice 'PASS photo imports cannot be public'; end $$;
do $$ begin
  update recipes set source_type = 'manual' where id = '10000000-0000-0000-0000-000000000003';
  raise exception 'FAIL source type changed';
exception when insufficient_privilege then raise notice 'PASS owner cannot change the source type'; end $$;
do $$ begin
  update recipes set source_url = null, source_site = null where id = '10000000-0000-0000-0000-000000000003';
  raise exception 'FAIL import credit removed';
exception when insufficient_privilege then raise notice 'PASS owner cannot remove the credit of an import'; end $$;
update recipes set title = 'Blog lasagna (less cheese)', notes = 'mine' where id = '10000000-0000-0000-0000-000000000003';
select pg_temp.check((select title from recipes where id = '10000000-0000-0000-0000-000000000003') = 'Blog lasagna (less cheese)', 'owner can still edit an import');
insert into recipes (id, owner_id, title, ingredients) values ('10000000-0000-0000-0000-000000000005', :A, 'Own soup', '[]')
  on conflict (id) do update set title = excluded.title;
-- The app's save is an upsert that never sends the source type (see saveRecipe)
insert into recipes (id, owner_id, title, source_url, source_site) values ('10000000-0000-0000-0000-000000000003', :A, 'Blog lasagna v2', 'https://blog.example/lasagna', 'blog.example')
  on conflict (id) do update set title = excluded.title, source_url = excluded.source_url, source_site = excluded.source_site;
select pg_temp.check((select title = 'Blog lasagna v2' and source_type = 'link' from recipes where id = '10000000-0000-0000-0000-000000000003'), 'app save of an import still works and keeps it an import');
select public.duplicate_recipe('10000000-0000-0000-0000-000000000003', '(copy)') as own_dup \gset
select pg_temp.check((select source_type = 'link' and source_site = 'blog.example' from recipes where id = :'own_dup'), 'own copy of an import stays an import with its credit');
update recipes set source_type = 'manual' where id = '10000000-0000-0000-0000-000000000005';
select pg_temp.check((select source_type from recipes where id = '10000000-0000-0000-0000-000000000005') = 'manual', 'self-written recipe keeps manual');

select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from recipes where visibility = 'public') = 1, 'public recipe visible to all');
select pg_temp.check((select count(*) from my_library) = 0, 'public recipe not in library until saved');
insert into saved_recipes (user_id, recipe_id) values (:C, '10000000-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from my_library) = 1, 'saved recipe appears in library');
select public.duplicate_recipe('10000000-0000-0000-0000-000000000002', '(copy)') as dup_id \gset
select pg_temp.check((select owner_id from recipes where id = :'dup_id') = :C, 'duplicate is owned by caller');
select pg_temp.check((select count(*) from recipes where owner_id = :C and visibility = 'private' and title = 'Shakshuka (copy)') = 1, 'duplicate is private');
select pg_temp.check((select source_type = 'copy' and original_recipe_id = '10000000-0000-0000-0000-000000000002' and source_author = 'Alice'
  from recipes where id = :'dup_id'), 'copy of another person''s recipe is marked as a copy with credit');
do $$ begin
  update recipes set visibility = 'public' where title = 'Shakshuka (copy)';
  raise exception 'FAIL copy made public';
exception when check_violation then raise notice 'PASS copies of other people''s recipes cannot be public'; end $$;
do $$ begin
  update recipes set source_author = null where title = 'Shakshuka (copy)';
  raise exception 'FAIL copy credit removed';
exception when insufficient_privilege then raise notice 'PASS copy credit cannot be removed'; end $$;
do $$ begin
  perform public.duplicate_recipe('10000000-0000-0000-0000-000000000003', '(copy)');
  raise exception 'FAIL duplicated a private recipe of someone else';
exception when no_data_found then raise notice 'PASS cannot duplicate a recipe you cannot see'; end $$;
insert into cook_logs (user_id, recipe_id) values (:C, '10000000-0000-0000-0000-000000000002');
select pg_temp.check((select last_cooked_at is not null from my_library where id = '10000000-0000-0000-0000-000000000002'), 'last cooked shows in library');

select pg_temp.as_user(:A);
insert into blocks (blocker_id, blocked_id) values (:A, :C);
select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from recipes where owner_id = :A) = 0, 'blocked user cannot see public recipes');
select pg_temp.check((select count(*) from profiles where id = :A) = 0, 'blocked user cannot see profile');
do $$ begin
  insert into follows (follower_id, followed_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
  raise exception 'FAIL blocked follow';
exception when insufficient_privilege then raise notice 'PASS blocked user cannot follow'; end $$;

-- Soft delete and entitlements
select pg_temp.as_user(:A);
update recipes set deleted_at = now() where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.check((select count(*) from my_library where id = '10000000-0000-0000-0000-000000000002') = 0, 'deleted recipe leaves library');
select pg_temp.check((select count(*) from recipes where id = '10000000-0000-0000-0000-000000000002') = 1, 'owner still sees Recently deleted');
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from recipes where id = '10000000-0000-0000-0000-000000000002') = 0, 'deleted recipe hidden from others');
update recipes set deleted_at = null where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.as_user(:A);
select pg_temp.check((select deleted_at is not null from recipes where id = '10000000-0000-0000-0000-000000000002'), 'others cannot restore');
update recipes set deleted_at = null where id = '10000000-0000-0000-0000-000000000002';
select pg_temp.check((select count(*) from my_library where id = '10000000-0000-0000-0000-000000000002') = 1, 'owner can restore from Recently deleted');
select pg_temp.as_user(:B);
do $$ begin
  update entitlements set plan = 'premium' where user_id = '00000000-0000-0000-0000-00000000000b';
  raise exception 'FAIL entitlement update allowed';
exception when insufficient_privilege then raise notice 'PASS users cannot grant themselves premium'; end $$;
select pg_temp.check((select plan from entitlements where user_id = :B) = 'free', 'entitlement unchanged');
select pg_temp.check((select username from profiles where id = :A) = 'alice', 'user can set own username (table grants present)');
do $$ begin
  perform public.purge_deleted_recipes();
  raise exception 'FAIL purge callable';
exception when insufficient_privilege then raise notice 'PASS purge is server-only'; end $$;

-- Share link web previews: callable without signing in, limited fields, respects off switch
select pg_temp.as_user(:A);
insert into recipes (id, owner_id, title, servings, prep_minutes, ingredients, steps, notes) values
 ('10000000-0000-0000-0000-000000000009', :A, 'Shakshuka', 2, 10,
  '[{"kind":"section","name":"Sauce"},{"kind":"item","quantity":4,"unit":"","name":"eggs"},{"kind":"item","quantity":1,"unit":"can","name":"tomatoes"},{"kind":"item","quantity":2,"unit":"cloves","name":"garlic"},{"kind":"item","quantity":1,"unit":"tsp","name":"cumin"}]',
  '[{"text":"secret step"}]', 'secret note');
reset role; -- links are made by the server (share_link_for); seed fixed codes here
insert into share_links (id, target_type, target_id, owner_id) values
 ('shareAbc123', 'recipe', '10000000-0000-0000-0000-000000000009', :A),
 ('shareOff4567', 'recipe', '10000000-0000-0000-0000-000000000009', :A);
set role authenticated;
update share_links set active = false where id = 'shareOff4567';
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  perform count(*) from public.recipes;
  raise exception 'FAIL anon can read recipes';
exception when insufficient_privilege then raise notice 'PASS anon cannot read recipes directly'; end $$;
select pg_temp.check((select public.share_preview('shareAbc123') ->> 'title') = 'Shakshuka', 'share preview works without sign-in');
select pg_temp.check((select (public.share_preview('shareAbc123') ->> 'ingredient_count')::int) = 4, 'preview counts ingredients, not section headers');
select pg_temp.check((select jsonb_array_length(public.share_preview('shareAbc123') -> 'first_ingredients')) = 3, 'preview shows only 3 ingredients');
select pg_temp.check((select public.share_preview('shareAbc123')::text not like '%secret%'), 'preview leaves out steps and notes');
select pg_temp.check((select public.share_preview('shareOff4567') ->> 'status') = 'inactive', 'turned-off link shows no preview');
select pg_temp.check((select public.share_preview('nope-nope-nope') ->> 'status') = 'not_found', 'unknown link not found');
select public.share_preview('shareAbc123', false);
reset role;
select pg_temp.check((select opens from share_links where id = 'shareAbc123') = 4, 'link opens are counted');
select pg_temp.as_user(:A);
update recipes set deleted_at = now() where id = '10000000-0000-0000-0000-000000000009';
select pg_temp.check((select public.share_preview('shareAbc123') ->> 'status') = 'inactive', 'deleted recipe shows no preview');

-- Previews of imported recipes: no source photo, credit included
reset role;
update recipes set cover_photo = 'a/b/blogphoto' where id = '10000000-0000-0000-0000-000000000003';
insert into share_links (id, target_type, target_id, owner_id) values
 ('shareImp1234', 'recipe', '10000000-0000-0000-0000-000000000003', :A),
 ('shareOwn1234', 'recipe', '10000000-0000-0000-0000-000000000005', :A);
update recipes set cover_photo = 'a/b/ownphoto' where id = '10000000-0000-0000-0000-000000000005';
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.check((select public.share_preview('shareImp1234') -> 'cover_photo') = 'null'::jsonb, 'imported recipe preview has no source photo');
select pg_temp.check((select public.share_preview('shareImp1234') ->> 'source_site') = 'blog.example'
  and (select (public.share_preview('shareImp1234') ->> 'imported')::boolean), 'imported recipe preview carries the credit');
select pg_temp.check((select public.share_preview('shareOwn1234') ->> 'cover_photo') = 'a/b/ownphoto', 'self-written recipe preview keeps its photo');
reset role;

-- Cookbook member cap
insert into auth.users (id) select ('00000000-0000-0000-0000-' || lpad(to_hex(1000 + g), 12, '0'))::uuid from generate_series(1, 50) g;
insert into cookbooks (id, owner_id, name) values ('20000000-0000-0000-0000-000000000009', :B, 'Big group');
insert into cookbook_members (cookbook_id, user_id, role)
  select '20000000-0000-0000-0000-000000000009', ('00000000-0000-0000-0000-' || lpad(to_hex(1000 + g), 12, '0'))::uuid, 'viewer' from generate_series(1, 49) g;
select pg_temp.check((select count(*) from cookbook_members where cookbook_id = '20000000-0000-0000-0000-000000000009') = 50, 'cookbook can reach 50 members');
do $$ begin
  insert into cookbook_members (cookbook_id, user_id, role) values ('20000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000001032', 'viewer');
  raise exception 'FAIL 51st member added';
exception when check_violation then raise notice 'PASS cookbook members capped at 50'; end $$;

-- Purge: recipes deleted over 30 days ago go, their photos are queued unless another recipe uses them
insert into recipes (id, owner_id, title, cover_photo, photos, steps, deleted_at) values
 ('10000000-0000-0000-0000-000000000010', :B, 'Old', 'b/old/cover', array['b/old/g1'], '[{"text":"x","photo":"b/old/step"}]', now() - interval '31 days'),
 ('10000000-0000-0000-0000-000000000011', :B, 'Recent', 'b/recent/cover', '{}', '[]', now() - interval '5 days'),
 ('10000000-0000-0000-0000-000000000012', :B, 'Old copy user', 'b/old/g1', '{}', '[]', null);
select pg_temp.check(public.purge_deleted_recipes() >= 1, 'purge removes old deleted recipes');
select pg_temp.check((select count(*) from recipes where id = '10000000-0000-0000-0000-000000000010') = 0, 'old deleted recipe is gone');
select pg_temp.check((select count(*) from recipes where id = '10000000-0000-0000-0000-000000000011') = 1, 'recently deleted recipe is kept');
select pg_temp.check((select array_agg(base order by base) from photo_purge_queue) = array['b/old/cover', 'b/old/step'], 'its photos are queued, except one still in use');
set role authenticated;
select pg_temp.as_user(:B);
do $$ begin
  perform count(*) from public.photo_purge_queue;
  if (select count(*) from public.photo_purge_queue) > 0 then raise exception 'FAIL users can read the purge queue'; end if;
  raise notice 'PASS purge queue is server-only';
exception when insufficient_privilege then raise notice 'PASS purge queue is server-only'; end $$;

-- Share links (RSP-25, RSP-26)
select pg_temp.as_user(:B);
insert into recipes (id, owner_id, title, cover_photo) values
 ('10000000-0000-0000-0000-000000000020', :B, 'Shakshuka', '00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-000000000020/p1');
insert into cookbooks (id, owner_id, name) values ('20000000-0000-0000-0000-000000000020', :B, 'Brunch');
do $$ begin
  insert into share_links (id, target_type, target_id, owner_id)
    values ('forgedlink1', 'recipe', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');
  raise exception 'FAIL app inserted a share link directly';
exception when insufficient_privilege then raise notice 'PASS app cannot insert share links directly'; end $$;
select set_config('t.rlink', public.share_link_for('recipe', '10000000-0000-0000-0000-000000000020'), false);
select pg_temp.check(current_setting('t.rlink') ~ '^[A-Za-z0-9_-]{16}$', 'share link code is 16 url-safe characters');
select pg_temp.check(public.share_link_for('recipe', '10000000-0000-0000-0000-000000000020') = current_setting('t.rlink'), 'sharing again reuses the link');
do $$ begin
  perform public.share_link_for('recipe', '10000000-0000-0000-0000-000000000012');
  raise notice 'PASS owner can share own recipe';
end $$;
select pg_temp.as_user(:C);
do $$ begin
  perform public.share_link_for('recipe', '10000000-0000-0000-0000-000000000020');
  raise exception 'FAIL non-owner made a share link';
exception when insufficient_privilege then raise notice 'PASS only the owner can share a recipe'; end $$;
select pg_temp.check(not public.can_view_recipe('10000000-0000-0000-0000-000000000020'), 'recipe hidden before opening the link');
select pg_temp.check(public.open_recipe_link(current_setting('t.rlink')) = '10000000-0000-0000-0000-000000000020', 'opening the link returns the recipe');
select pg_temp.check((select count(*) from recipes where id = '10000000-0000-0000-0000-000000000020') = 1, 'link holder sees the full recipe');
select pg_temp.check(public.can_view_photo('00000000-0000-0000-0000-00000000000b/10000000-0000-0000-0000-000000000020/p1_800.jpg'), 'link holder sees its photo');
insert into saved_recipes (user_id, recipe_id) values (:C, '10000000-0000-0000-0000-000000000020');
select pg_temp.check((select count(*) from my_library where id = '10000000-0000-0000-0000-000000000020') = 1, 'link holder can save it to their library');
do $$ begin
  perform public.open_recipe_link('doesnotexist');
  raise exception 'FAIL unknown link opened';
exception when no_data_found then raise notice 'PASS unknown link is not found'; end $$;
select pg_temp.as_user(:B);
update share_links set active = false where id = current_setting('t.rlink');
select pg_temp.as_user(:C);
select pg_temp.check(not public.can_view_recipe('10000000-0000-0000-0000-000000000020'), 'turning the link off removes access');
do $$ begin
  perform public.open_recipe_link(current_setting('t.rlink'));
  raise exception 'FAIL link that is off opened';
exception when no_data_found then raise notice 'PASS link that is off is not found'; end $$;
select pg_temp.as_user(:B);
select pg_temp.check(public.share_link_for('recipe', '10000000-0000-0000-0000-000000000020') <> current_setting('t.rlink'), 'sharing after turning off makes a new link');
select set_config('t.clink', public.share_link_for('cookbook', '20000000-0000-0000-0000-000000000020'), false);
select pg_temp.as_user(:C);
select pg_temp.check(public.join_cookbook_link(current_setting('t.clink')) = '20000000-0000-0000-0000-000000000020', 'cookbook link joins the cookbook');
select pg_temp.check(public.cookbook_role_of('20000000-0000-0000-0000-000000000020', :C) = 'viewer', 'joined as a viewer');
select pg_temp.check(public.join_cookbook_link(current_setting('t.clink')) = '20000000-0000-0000-0000-000000000020', 'joining twice is fine');
select pg_temp.check((select count(*) from cookbook_members where cookbook_id = '20000000-0000-0000-0000-000000000020') = 2, 'no duplicate membership');

reset role;
-- Account deletion cascades everything
delete from auth.users where id = :A;
select pg_temp.check((select count(*) from recipes where owner_id = :A) = 0 and (select count(*) from cookbooks where owner_id = :A) = 0, 'account deletion removes all data');
\echo ALL_RLS_TESTS_PASSED
