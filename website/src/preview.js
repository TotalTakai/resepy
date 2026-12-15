// Web previews for share links: resepy.com/r/<code> (recipe) and resepy.com/c/<code> (cookbook).
// People with the app never see these pages: iOS Universal Links and Android App Links open the
// app instead. Everyone else gets a small preview and a way to get the app.
import { config } from './config.js';
import { esc } from './html.js';
import { page, storeButtons } from './layout.js';

const RTL = new Set(['he', 'ar', 'fa', 'ur', 'yi']);

export function formatMinutes(min) {
  if (!min || min <= 0) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾', 0.33: '⅓', 0.67: '⅔' };
export function formatQuantity(q) {
  if (q === null || q === undefined || q === '') return '';
  const n = Number(q);
  if (!Number.isFinite(n)) return String(q);
  const whole = Math.floor(n);
  const frac = FRACTIONS[Math.round((n - whole) * 100) / 100];
  if (frac) return whole ? `${whole}${frac}` : frac;
  return String(Math.round(n * 100) / 100);
}

export const formatIngredient = (i) =>
  [formatQuantity(i.quantity), i.unit, i.name].filter((s) => s && String(s).trim()).join(' ');

const stores = (env) => storeButtons({ appStoreUrl: env.APP_STORE_URL || config.appStoreUrl, playStoreUrl: env.PLAY_STORE_URL || config.playStoreUrl });

const smartBanner = (env, path) =>
  env.APPLE_APP_ID ? `<meta name="apple-itunes-app" content="app-id=${esc(env.APPLE_APP_ID)}, app-argument=${esc(config.siteUrl + path)}">` : '';

const openInApp = (path) =>
  `<p class="open"><a class="btn btn-secondary" href="${config.appScheme}:/${esc(path)}">Already have Resepy? Open it</a></p>`;

/** "Originally by Dana on blog.example", linked to the source when there is one. */
function credit(data) {
  const parts = [
    data.source_author && `by <span dir="auto">${esc(data.source_author)}</span>`,
    data.source_site && `${data.source_author ? 'on' : 'from'} ${esc(data.source_site)}`,
  ].filter(Boolean);
  if (!parts.length) return '';
  const text = `Originally ${parts.join(' ')}`;
  const safeUrl = /^https?:\/\//i.test(data.source_url || '') ? data.source_url : null;
  return `<p class="source" dir="ltr">${safeUrl ? `<a href="${esc(safeUrl)}" rel="nofollow noopener" target="_blank">${text}</a>` : text}</p>`;
}

export function recipePage(data, code, env, { hasPhoto }) {
  const path = `/r/${code}`;
  const total = formatMinutes((data.prep_minutes || 0) + (data.cook_minutes || 0));
  const facts = [
    total && `${total}`,
    data.servings && `Serves ${data.servings}`,
    data.ingredient_count && `${data.ingredient_count} ingredient${data.ingredient_count === 1 ? '' : 's'}`,
  ].filter(Boolean);
  const shown = data.first_ingredients ?? [];
  const more = Math.max(0, (data.ingredient_count ?? 0) - shown.length);
  const lang = data.language || 'en';
  const dir = RTL.has(lang.split('-')[0]) ? 'rtl' : 'ltr';
  // An imported recipe was saved by the sharer, not written by them; the credit names the original.
  const byWord = data.imported ? 'saved by' : 'by';
  const by = data.author ? `${byWord} ${data.author}` : '';
  const photoUrl = `${config.siteUrl}${path}/photo.jpg`;
  const description = [total, data.servings && `serves ${data.servings}`, by].filter(Boolean).join(' · ') || 'A recipe on Resepy';

  return page({
    title: `${data.title} · Resepy`,
    ogTitle: total ? `${data.title} (${total})` : data.title,
    description: `${description}. Open it in Resepy to see the full recipe.`,
    path,
    noindex: true,
    image: hasPhoto ? photoUrl : undefined,
    imageAlt: data.title,
    head: smartBanner(env, path),
    body: `
<article class="wrap preview">
  <div class="photo">${
    hasPhoto
      ? `<img src="${esc(path)}/photo.jpg" alt="${esc(data.title)}" width="800" height="600">`
      : '<img class="symbol" src="/img/resepy-symbol.svg" alt="">'
  }</div>
  <div lang="${esc(lang)}" dir="${dir}">
    <h1>${esc(data.title)}</h1>
    ${data.author ? `<p class="by"><span dir="auto">${byWord} ${esc(data.author)}</span>${data.username ? `<span class="handle" dir="ltr">@${esc(data.username)}</span>` : ''}</p>` : ''}
    ${facts.length ? `<div class="facts" dir="ltr">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    ${
      shown.length
        ? `<section class="ingredients" aria-label="Ingredients">
      <h2 dir="ltr">Ingredients</h2>
      <ul>${shown.map((i) => `<li>${esc(formatIngredient(i))}</li>`).join('')}${
            more ? `<li class="more" dir="ltr">+ ${more} more in the app</li>` : ''
          }</ul>
    </section>`
        : ''
    }
    ${credit(data)}
  </div>
  <div class="get">
    <p>Get Resepy free to see the full recipe, cook it step by step and save it to your cookbook.</p>
    ${stores(env)}
    ${openInApp(path)}
  </div>
</article>`,
  });
}

export function cookbookPage(data, code, env, { hasPhoto }) {
  const path = `/c/${code}`;
  const count = data.recipe_count ?? 0;
  const who = data.author || 'A Resepy cook';
  return page({
    title: `${data.title} · Resepy cookbook`,
    ogTitle: `${who} shared a cookbook: ${data.title}`,
    description: `${count} recipe${count === 1 ? '' : 's'}. Join the cookbook in Resepy to cook from them.`,
    path,
    noindex: true,
    image: hasPhoto ? `${config.siteUrl}${path}/photo.jpg` : undefined,
    imageAlt: data.title,
    head: smartBanner(env, path),
    body: `
<article class="wrap preview">
  <div class="photo">${
    hasPhoto
      ? `<img src="${esc(path)}/photo.jpg" alt="${esc(data.title)}" width="800" height="600">`
      : '<img class="symbol" src="/img/resepy-symbol.svg" alt="">'
  }</div>
  <h1 dir="auto">${esc(data.title)}</h1>
  <p class="by"><span dir="auto">${esc(who)}</span> invited you to their cookbook.</p>
  <div class="facts"><span>${count} recipe${count === 1 ? '' : 's'}</span></div>
  <div class="get">
    <p>Get Resepy free to join the cookbook and cook from every recipe in it.</p>
    ${stores(env)}
    ${openInApp(path)}
  </div>
</article>`,
  });
}

/** Link turned off, recipe deleted, or unknown code. */
export function gonePage(kind, env) {
  const title =
    kind === 'not_found'
      ? "This link doesn't lead to a recipe"
      : kind === 'cookbook'
        ? 'This cookbook is no longer shared'
        : 'This recipe is no longer shared';
  const text =
    kind === 'not_found'
      ? 'Check that the link was copied in full, or ask the person who sent it for a new one.'
      : 'The cook has turned this link off. Ask them to share it again if you were hoping to cook it.';
  return page({
    title: `${title} · Resepy`,
    description: text,
    path: '/',
    noindex: true,
    body: `
<div class="wrap gone">
  <img src="/img/resepy-symbol.svg" alt="">
  <h1>${title}</h1>
  <p>${text}</p>
  ${stores(env)}
</div>`,
  });
}

export function errorPage() {
  return page({
    title: 'Something went wrong · Resepy',
    description: 'Something went wrong.',
    path: '/',
    noindex: true,
    body: `
<div class="wrap gone">
  <img src="/img/resepy-symbol.svg" alt="">
  <h1>We couldn't load this recipe</h1>
  <p>Something went wrong on our side. Please try again in a minute.</p>
  <a class="btn btn-primary" href="">Try again</a>
</div>`,
  });
}
