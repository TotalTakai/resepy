# Resepy

Save, organize, share and cook your recipes. iOS and Android app built with Expo (React Native) and Supabase.
Brand: **Tomato Pop** (see `src/theme/theme.ts`, logos in `src/components/Logo.tsx`).

## First tester build (Jan 1, 2027) covers

- Sign in with email, Google and Apple; pick a username
- Create and edit recipes: cover + up to 10 photos, structured ingredients (paste a list to split it), steps with photos and timers, tags, notes, source link; drafts autosave
- Library: photo cards, search (title, ingredients, tags, notes), sort by recently added, recently cooked, A to Z; readable offline
- Recipe view with duplicate and delete (30-day Recently deleted)
- Cooking mode: one step at a time in big type, screen stays awake, tick off ingredients, timers that alert in the background, mark as cooked
- Account deletion from Profile

The database schema already contains the full MVP model (public recipes, follows, shared cookbooks, share links, inbox, blocks, reports, premium entitlements, AI jobs), with row-level security.

## Website

resepy.com (landing page, privacy policy, terms, support, account deletion and shared recipe previews) lives in `website/`. See `website/README.md`.

## Setup

```bash
npm install
cp .env.example .env          # Supabase URL + publishable key
npx expo start                # needs a development build (see below), not Expo Go
```

Native modules (Apple sign-in, notifications, image tools) need a development build:
`npx eas-cli@latest build --profile development --platform ios|android`.

### Supabase

1. Run `supabase/migrations/*.sql` in the SQL editor (or `supabase link --project-ref <ref> && supabase db push`).
2. Deploy the account deletion function: `supabase functions deploy delete-account`.
3. Auth > URL configuration: add `resepy://auth/callback` to redirect URLs.
4. Auth > Providers: enable Google (OAuth client IDs) and Apple (Services ID + key).
5. Recently deleted cleanup. The migrations schedule two daily jobs with `pg_cron`: purging recipes deleted over 30 days ago (03:00 UTC), and removing their photo files (03:15 UTC). The photo job needs the `purge-photos` function and a shared secret:
   ```bash
   supabase functions deploy purge-photos
   supabase secrets set PURGE_PHOTOS_SECRET=<a long random string>
   ```
   Then in the SQL editor, store the project URL and the same secret in Vault:
   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
   select vault.create_secret('<the same random string>', 'purge_photos_secret');
   ```
   Check the jobs with `select * from cron.job;` and their runs with `select * from cron.job_run_details order by start_time desc;`.

## Builds

- Every pull request runs type checks, unit tests and the database privacy tests (`.github/workflows/checks.yml`).
- Cloud builds: GitHub, then Actions, then **EAS build**, then Run workflow. Needs the `EXPO_TOKEN` repository secret.
- The Supabase URL and publishable key for builds live in `eas.json` (both are public values).

## Languages and right-to-left

All interface text is in `src/i18n/locales/en.json`. Add a language by adding `<code>.json` and registering it in
`src/i18n/index.ts`. Layouts use start/end spacing and `textStart`, directional icons mirror via `Directional.tsx`,
and `applyLayoutDirection()` flips the app for Hebrew, Arabic, Persian and Urdu. Fonts per script come from `fontsFor()`.

## Checks

```bash
npm run typecheck
npm test                      # ingredient parser
npm run test:sql              # schema + privacy rules on a local Postgres (PGHOST/PGPORT/PGUSER)
```
