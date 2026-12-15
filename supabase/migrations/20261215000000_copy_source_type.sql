-- A recipe copied from another person's recipe counts as imported, like a web or photo import.
-- Kept in its own migration: a new enum value can't be used in the transaction that adds it.
alter type public.source_type add value if not exists 'copy';
