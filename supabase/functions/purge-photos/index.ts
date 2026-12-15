// Removes the photo files of recipes purged from Recently deleted.
// purge_deleted_recipes() (daily, 03:00 UTC) queues each freed photo in photo_purge_queue; this
// function (daily, 03:15 UTC, called by pg_cron) deletes the files and empties the queue.
// It is called with a shared secret, not a user's token:
//   supabase secrets set PURGE_PHOTOS_SECRET=<random string>
// and the same value in Vault as purge_photos_secret (see README, Supabase setup).
// Deploy: supabase functions deploy purge-photos
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'recipe-photos';
const SIZES = [300, 800, 1600];
const BATCH = 300; // queue rows per round; 3 files each

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const expected = Deno.env.get('PURGE_PHOTOS_SECRET');
  const given = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!expected || given !== expected) return new Response('Unauthorized', { status: 401 });

  const url = Deno.env.get('SUPABASE_URL')!;
  const secret = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, secret, { auth: { persistSession: false } });

  let removed = 0;
  for (let round = 0; round < 50; round++) {
    const { data: rows, error } = await admin.from('photo_purge_queue').select('base').limit(BATCH);
    if (error) return new Response(JSON.stringify({ error: error.message, removed }), { status: 500 });
    if (!rows?.length) break;
    const bases = rows.map((r) => r.base as string);
    const paths = bases.flatMap((b) => SIZES.map((s) => `${b}_${s}.jpg`));
    // Removing a file that is already gone is not an error, so a retry after a failure is safe.
    const { error: removeError } = await admin.storage.from(BUCKET).remove(paths);
    if (removeError) return new Response(JSON.stringify({ error: removeError.message, removed }), { status: 500 });
    const { error: dequeueError } = await admin.from('photo_purge_queue').delete().in('base', bases);
    if (dequeueError) return new Response(JSON.stringify({ error: dequeueError.message, removed }), { status: 500 });
    removed += bases.length;
  }
  return new Response(JSON.stringify({ removed }), { headers: { 'Content-Type': 'application/json' } });
});
