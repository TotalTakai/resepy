# resepy.com

The Resepy website: a landing page, the pages the app stores require, and web previews for shared recipe links.

| Path | What it is |
| --- | --- |
| `/` | Landing page |
| `/privacy/` | Privacy policy (App Store and Google Play both require a URL) |
| `/terms/` | Terms of use |
| `/support/` | Help and contact (App Store "Support URL") |
| `/delete-account/` | How to delete an account (Google Play "Delete account URL") |
| `/r/<code>` | Shared recipe preview: photo, title, author, times, servings, first 3 ingredients |
| `/c/<code>` | Shared cookbook invite |
| `/.well-known/apple-app-site-association` | iOS Universal Links, so `/r/` and `/c/` links open the app |
| `/.well-known/assetlinks.json` | Android App Links, same purpose |

It runs on **Cloudflare Workers** (free plan): static files from `public/`, and `src/worker.js` for share links and the app link files. Pages are plain HTML and CSS built from `src/pages/*.js`; the colors, type and spacing mirror `brand/tokens.json`, and fonts (Fredoka, Rubik) are self-hosted, so the site uses no cookies or third-party requests.

Share previews read the `share_preview` database function (`supabase/migrations/20261213000000_share_previews.sql`). It works without signing in and returns only the preview fields, never steps or notes. All previews are `noindex`.

## Develop

```bash
cd website
npm install
npm run build        # renders src/pages into public/
npm test
npm run dev          # http://localhost:8787
```

For local share previews, create `website/.dev.vars` (git-ignored) with any values you want to override, for example `SUPABASE_SECRET_KEY=...`.

Text that changes often (store links, contact emails, operator name) lives in `src/config.js`.

## First deploy

1. **Move DNS to Cloudflare.** Add `resepy.com` as a site in a free Cloudflare account, then in Namecheap set the domain's nameservers to the two Cloudflare gives you (Domain List, Manage, Nameservers, Custom DNS).
2. **Set up email forwarding.** In Cloudflare, Email, Email Routing: forward `hello@resepy.com` and `privacy@resepy.com` to your own inbox. The pages and the store listings use these addresses.
3. **Deploy.** Every change to `website/` merged into main deploys itself through GitHub Actions (`.github/workflows/website-deploy.yml`). It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (Cloudflare, My Profile, API Tokens, template "Edit Cloudflare Workers") and `CLOUDFLARE_ACCOUNT_ID` (Cloudflare, Account home, the three-dot menu next to the account, Copy account ID). To deploy by hand instead: `npx wrangler login`, then `npm run deploy` from `website/`. Either way, `wrangler.jsonc` attaches `resepy.com` and `www.resepy.com`.
4. **Photo previews (optional but recommended).** In Cloudflare, Workers & Pages, resepy-website, Settings, Variables and secrets, add a **Secret** named `SUPABASE_SECRET_KEY` with the secret key from Supabase (Project settings, API keys). Or run `npx wrangler secret put SUPABASE_SECRET_KEY`. Without it, previews show the Resepy symbol instead of the recipe photo.
5. **Apply the database migration** with the others (`supabase db push`, or paste it into the SQL editor).

## When the developer accounts are ready

Fill in these values in `wrangler.jsonc` (`vars`) and redeploy:

| Value | Where to find it |
| --- | --- |
| `APPLE_TEAM_ID` | developer.apple.com, Account, Membership details, Team ID |
| `ANDROID_CERT_SHA256` | Play Console, your app, Test and release, App integrity, App signing key certificate, SHA-256. Add the EAS upload key too (`npx eas-cli credentials`), comma separated |
| `APPLE_APP_ID` | App Store Connect, your app, App Information, Apple ID (shows a "Get the app" banner in Safari) |
| `APP_STORE_URL`, `PLAY_STORE_URL` | The live listing URLs. Also set them in `src/config.js` so the static pages link to them |

The app also needs to claim the domain (in `app.json`: `ios.associatedDomains: ["applinks:resepy.com"]` and an Android intent filter for `https://resepy.com/r` and `/c` with `autoVerify`) and a route that opens `/r/<code>` and `/c/<code>`.
