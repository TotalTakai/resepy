// Renders the static pages into public/. Run with: npm run build
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { deleteAccount } from '../src/pages/delete-account.js';
import { home } from '../src/pages/home.js';
import { notFound } from '../src/pages/not-found.js';
import { privacy } from '../src/pages/privacy.js';
import { support } from '../src/pages/support.js';
import { terms } from '../src/pages/terms.js';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const pages = {
  'index.html': home,
  'privacy/index.html': privacy,
  'terms/index.html': terms,
  'support/index.html': support,
  'delete-account/index.html': deleteAccount,
  '404.html': notFound,
};
for (const [file, render] of Object.entries(pages)) {
  const path = join(out, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, render());
  console.log('wrote', file);
}
