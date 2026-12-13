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
exception when check_violation then raise notice 'PASS web imports cannot be public'; end $$;

select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from recipes where visibility = 'public') = 1, 'public recipe visible to all');
select pg_temp.check((select count(*) from my_library) = 0, 'public recipe not in library until saved');
insert into saved_recipes (user_id, recipe_id) values (:C, '10000000-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from my_library) = 1, 'saved recipe appears in library');
select public.duplicate_recipe('10000000-0000-0000-0000-000000000002', '(copy)') as dup_id \gset
select pg_temp.check((select owner_id from recipes where id = :'dup_id') = :C, 'duplicate is owned by caller');
select pg_temp.check((select count(*) from recipes where owner_id = :C and visibility = 'private' and title = 'Shakshuka (copy)') = 1, 'duplicate is private');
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
update entitlements set plan = 'premium' where user_id = :B;
select pg_temp.check((select plan from entitlements where user_id = :B) = 'free', 'users cannot grant themselves premium');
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
insert into share_links (id, target_type, target_id, owner_id) values
 ('shareAbc123', 'recipe', '10000000-0000-0000-0000-000000000009', :A),
 ('shareOff4567', 'recipe', '10000000-0000-0000-0000-000000000009', :A);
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

reset role;
-- Account deletion cascades everything
delete from auth.users where id = :A;
select pg_temp.check((select count(*) from recipes where owner_id = :A) = 0 and (select count(*) from cookbooks where owner_id = :A) = 0, 'account deletion removes all data');
\echo ALL_RLS_TESTS_PASSED
