// resepy.com: static pages from public/, plus share link previews and app link files.
import { config } from './config.js';
import { cookbookPage, errorPage, gonePage, recipePage } from './preview.js';

const CODE = /^[A-Za-z0-9_-]{8,64}$/;
const PHOTO_BUCKET = 'recipe-photos';
const PHOTO_SIZE = 800; // the app uploads _300, _800 and _1600 versions of every photo

const html = (body, status = 200) =>
  new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': status === 200 ? 'public, max-age=60' : 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
    },
  });

const json = (data) =>
  new Response(JSON.stringify(data, null, 2), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' },
  });

/** Calls the share_preview database function. Needs no sign-in; returns only preview fields. */
export async function fetchPreview(env, code, countOpen = true) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/share_preview`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ code, count_open: countOpen }),
  });
  // Include Supabase's reason (for example a missing function) so it shows in the Cloudflare logs.
  if (!res.ok) throw new Error(`share_preview ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

/** Photos live in a private bucket, so the worker signs a short-lived URL with the server key. */
async function signedPhotoUrl(env, base) {
  const object = `${base}_${PHOTO_SIZE}.jpg`;
  const res = await fetch(`${env.SUPABASE_URL}/storage/v1/object/sign/${PHOTO_BUCKET}/${object}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ expiresIn: 300 }),
  });
  if (!res.ok) return null;
  const { signedURL } = await res.json();
  return signedURL ? `${env.SUPABASE_URL}/storage/v1${signedURL}` : null;
}

async function sharePage(env, kind, code) {
  if (!CODE.test(code)) return html(gonePage('not_found', env), 404);
  let data;
  try {
    data = await fetchPreview(env, code);
  } catch (e) {
    console.error(e);
    return html(errorPage(), 503);
  }
  const expected = kind === 'r' ? 'recipe' : 'cookbook';
  if (data.status === 'not_found' || (data.type && data.type !== expected)) return html(gonePage('not_found', env), 404);
  if (data.status !== 'ok') return html(gonePage(expected, env), 410);
  const hasPhoto = Boolean(data.cover_photo && env.SUPABASE_SECRET_KEY);
  return html(kind === 'r' ? recipePage(data, code, env, { hasPhoto }) : cookbookPage(data, code, env, { hasPhoto }));
}

/** Streams the cover photo, so link previews (WhatsApp, Messages) get a stable image URL. */
async function sharePhoto(env, kind, code) {
  if (!CODE.test(code) || !env.SUPABASE_SECRET_KEY) return new Response('Not found', { status: 404 });
  let data;
  try {
    data = await fetchPreview(env, code, false);
  } catch {
    return new Response('Unavailable', { status: 503 });
  }
  const expected = kind === 'r' ? 'recipe' : 'cookbook';
  if (data.status !== 'ok' || data.type !== expected || !data.cover_photo) return new Response('Not found', { status: 404 });
  const url = await signedPhotoUrl(env, data.cover_photo);
  if (!url) return new Response('Not found', { status: 404 });
  const img = await fetch(url);
  if (!img.ok) return new Response('Not found', { status: 404 });
  return new Response(img.body, {
    headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' },
  });
}

/** iOS Universal Links. Needs APPLE_TEAM_ID (Apple Developer account, Membership details). */
function appleAppSiteAssociation(env) {
  if (!env.APPLE_TEAM_ID) return new Response('Not configured', { status: 404 });
  return json({
    applinks: {
      details: [
        {
          appIDs: [`${env.APPLE_TEAM_ID}.${config.bundleId}`],
          components: [
            { '/': '/r/*', comment: 'Shared recipes' },
            { '/': '/c/*', comment: 'Shared cookbooks' },
          ],
        },
      ],
    },
    webcredentials: { apps: [`${env.APPLE_TEAM_ID}.${config.bundleId}`] },
  });
}

/** Android App Links. Needs ANDROID_CERT_SHA256 (comma-separated signing certificate fingerprints). */
function assetLinks(env) {
  const prints = (env.ANDROID_CERT_SHA256 || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!prints.length) return new Response('Not configured', { status: 404 });
  return json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: config.bundleId, sha256_cert_fingerprints: prints },
    },
  ]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/.well-known/apple-app-site-association' || path === '/apple-app-site-association') {
      return appleAppSiteAssociation(env);
    }
    if (path === '/.well-known/assetlinks.json') return assetLinks(env);

    const share = path.match(/^\/(r|c)\/([^/]+)\/?$/);
    if (share && request.method === 'GET') return sharePage(env, share[1], share[2]);
    const photo = path.match(/^\/(r|c)\/([^/]+)\/photo\.jpg$/);
    if (photo && request.method === 'GET') return sharePhoto(env, photo[1], photo[2]);

    return env.ASSETS.fetch(request);
  },
};
