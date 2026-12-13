// Run: npm test. Exercises the worker with a fake Supabase and a fake static assets binding.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import worker from '../src/worker.js';
import { formatIngredient, formatMinutes } from '../src/preview.js';

const env = {
  SUPABASE_URL: 'https://db.example',
  SUPABASE_PUBLISHABLE_KEY: 'pk',
  ASSETS: { fetch: () => new Response('asset') },
};
const realFetch = globalThis.fetch;
afterEach(() => (globalThis.fetch = realFetch));

const fakeDb = (rows) => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init?.body });
    const { code } = JSON.parse(init.body);
    return Response.json(rows[code] ?? { status: 'not_found' });
  };
  return calls;
};
const get = (path, e = env) => worker.fetch(new Request('https://resepy.com' + path), e);

test('recipe preview shows title, author, 3 ingredients and escapes HTML', async () => {
  fakeDb({
    abcdefgh1: {
      status: 'ok', type: 'recipe', title: '<script>x</script> Soup', author: 'Dana', username: 'dana',
      servings: 2, prep_minutes: 5, cook_minutes: 70, ingredient_count: 5,
      first_ingredients: [{ quantity: 1.5, unit: 'cups', name: 'rice' }, { quantity: null, unit: '', name: 'salt' }, { quantity: 2, unit: '', name: 'eggs' }],
    },
  });
  const res = await get('/r/abcdefgh1');
  const body = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.ok(!body.includes('<script>x'));
  assert.ok(body.includes('&lt;script&gt;x&lt;/script&gt; Soup'));
  assert.ok(body.includes('1½ cups rice'));
  assert.ok(body.includes('+ 2 more in the app'));
  assert.ok(body.includes('1 h 15 min'));
  assert.ok(body.includes('resepy://r/abcdefgh1'));
  assert.ok(!body.includes('/r/abcdefgh1/photo.jpg'), 'no photo without a server key');
});

test('turned-off and unknown links', async () => {
  fakeDb({ offoffoff1: { status: 'inactive', type: 'recipe' } });
  const off = await get('/r/offoffoff1');
  assert.equal(off.status, 410);
  assert.ok((await off.text()).includes('This recipe is no longer shared'));
  assert.equal((await get('/r/unknown123')).status, 404);
});

test('bad codes never reach the database', async () => {
  const calls = fakeDb({});
  assert.equal((await get('/r/short')).status, 404);
  assert.equal((await get('/r/has%20space%20here')).status, 404);
  assert.equal(calls.length, 0);
});

test('a recipe code under /c/ is not shown as a cookbook', async () => {
  fakeDb({ abcdefgh1: { status: 'ok', type: 'recipe', title: 'x' } });
  assert.equal((await get('/c/abcdefgh1')).status, 404);
});

test('database errors show a friendly 503', async () => {
  globalThis.fetch = async () => new Response('boom', { status: 500 });
  assert.equal((await get('/r/abcdefgh1')).status, 503);
});

test('app link files are served only once configured', async () => {
  assert.equal((await get('/.well-known/apple-app-site-association')).status, 404);
  assert.equal((await get('/.well-known/assetlinks.json')).status, 404);
  const e = { ...env, APPLE_TEAM_ID: 'TEAM123456', ANDROID_CERT_SHA256: 'aa:bb, cc:dd' };
  const aasa = await (await get('/.well-known/apple-app-site-association', e)).json();
  assert.deepEqual(aasa.applinks.details[0].appIDs, ['TEAM123456.com.resepy.app']);
  assert.deepEqual(aasa.applinks.details[0].components.map((c) => c['/']), ['/r/*', '/c/*']);
  const links = await (await get('/.well-known/assetlinks.json', e)).json();
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, ['AA:BB', 'CC:DD']);
});

test('everything else is a static asset', async () => {
  assert.equal(await (await get('/privacy/')).text(), 'asset');
});

test('formatting helpers', () => {
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(120), '2 h');
  assert.equal(formatMinutes(0), null);
  assert.equal(formatIngredient({ quantity: 0.25, unit: 'tsp', name: 'salt' }), '¼ tsp salt');
});
