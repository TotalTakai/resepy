// Deletes the signed-in user's account: their photo files, then the auth user.
// Deleting the auth user cascades to every row they own (profiles, recipes, cookbooks, ...).
// Deploy: supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'recipe-photos';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const url = Deno.env.get('SUPABASE_URL')!;
  const secret = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, secret, { auth: { persistSession: false } });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return new Response('Unauthorized', { status: 401 });
  const uid = userData.user.id;

  // Remove every file under <uid>/ (one folder per recipe).
  const { data: folders } = await admin.storage.from(BUCKET).list(uid, { limit: 1000 });
  for (const folder of folders ?? []) {
    const prefix = `${uid}/${folder.name}`;
    const { data: files } = await admin.storage.from(BUCKET).list(prefix, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${prefix}/${f.name}`);
    if (paths.length) await admin.storage.from(BUCKET).remove(paths);
  }

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  return new Response(JSON.stringify({ deleted: true }), { headers: { 'Content-Type': 'application/json' } });
});
