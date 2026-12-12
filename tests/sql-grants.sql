grant all on all tables in schema public to authenticated;
grant all on storage.objects to authenticated;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.purge_deleted_recipes() from authenticated;
