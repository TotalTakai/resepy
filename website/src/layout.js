import { config } from './config.js';
import { esc } from './html.js';

const appleIcon = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.65-.39 6.58 1.1 8.73.73 1.05 1.6 2.23 2.73 2.19 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.85.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.3-3.49zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.67-.92 2.66.97.08 1.96-.49 2.56-1.21z"/></svg>`;
const playIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#34A853" d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.7-.6-1.2V3.5c0-.5.2-1 .6-1.2z"/><path fill="#FBBC04" d="m16.8 15.4-3.4-3.4 3.4-3.4 3.8 2.2c1.1.6 1.1 1.8 0 2.4l-3.8 2.2z"/><path fill="#EA4335" d="M16.8 15.4 13.4 12l-9.8 9.7c.4.2.9.2 1.4-.1l11.8-6.2z"/><path fill="#4285F4" d="M16.8 8.6 5 2.4c-.5-.3-1-.3-1.4-.1l9.8 9.7 3.4-3.4z"/></svg>`;

/** App Store and Google Play buttons. A store without a URL shows as "Coming soon". */
export function storeButtons({ appStoreUrl = config.appStoreUrl, playStoreUrl = config.playStoreUrl } = {}) {
  const badge = (url, icon, store) =>
    url
      ? `<a class="store" href="${esc(url)}">${icon}<span><small>Get it on</small><strong>${store}</strong></span></a>`
      : `<span class="store" aria-disabled="true">${icon}<span><small>Coming soon to</small><strong>${store}</strong></span></span>`;
  return `<div class="stores">${badge(appStoreUrl, appleIcon, 'App Store')}${badge(playStoreUrl, playIcon, 'Google Play')}</div>`;
}

const header = `
<header class="site-header">
  <div class="wrap">
    <a class="logo" href="/" aria-label="Resepy home"><img src="/img/resepy-combination.svg" alt="Resepy" width="117" height="40"></a>
    <nav aria-label="Main">
      <a class="hide-sm" href="/#features">Features</a>
      <a class="hide-sm" href="/#sharing">Sharing</a>
      <a href="/support/">Help</a>
    </nav>
  </div>
</header>`;

const footer = () => `
<footer class="site-footer">
  <div class="wrap">
    <a href="/" aria-label="Resepy home"><img src="/img/resepy-wordmark.svg" alt="Resepy" width="86" height="28"></a>
    <nav aria-label="Footer">
      <a href="/support/">Help and contact</a>
      <a href="/privacy/">Privacy policy</a>
      <a href="/terms/">Terms of use</a>
      <a href="/delete-account/">Delete your account</a>
    </nav>
    <p>© ${new Date().getFullYear()} ${esc(config.operatorName)}. Made for people who love food.</p>
  </div>
</footer>`;

/**
 * A full HTML page.
 * @param {{ title: string, description: string, path: string, body: string, head?: string,
 *           noindex?: boolean, image?: string, imageAlt?: string, lang?: string, dir?: string }} p
 */
export function page(p) {
  const url = config.siteUrl + p.path;
  const image = p.image ?? `${config.siteUrl}/img/og-default.png`;
  return `<!doctype html>
<html lang="${esc(p.lang ?? 'en')}"${p.dir ? ` dir="${esc(p.dir)}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${esc(url)}">`}
<meta name="theme-color" content="#FFF7EE">
<link rel="icon" href="/img/resepy-symbol.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/rubik-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/fredoka-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
<meta property="og:site_name" content="Resepy">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.ogTitle ?? p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(p.imageAlt ?? 'Resepy')}">
<meta name="twitter:card" content="summary_large_image">
${p.head ?? ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${header}
<main id="main">
${p.body}
</main>
${footer()}
</body>
</html>
`;
}
