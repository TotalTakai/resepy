import { page, storeButtons } from '../layout.js';

const icon = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const icons = {
  book: icon('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'),
  sparkles: icon('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15v4M17 17h4"/>'),
  timer: icon('<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>'),
  share: icon('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>'),
  users: icon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  search: icon('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
};

const feature = (ic, title, text, plus = false) => `
  <article class="feature">
    <div class="icon">${ic}</div>
    <h3>${title}</h3>
    <p>${text}</p>
    ${plus ? '<span class="pill pill-plus">Resepy Plus</span>' : ''}
  </article>`;

// Food photos live in public/img/food/ (free-licensed, see public/img/food/CREDITS.md).
const card = (photo, title, meta) => `
  <div class="card"><div class="ph"><img src="/img/food/${photo}-sm.jpg" alt="" width="320" height="256"></div><div class="t">${title}<span class="m">${meta}</span></div></div>`;

export const home = () =>
  page({
    title: 'Resepy: save, cook and share your recipes',
    ogTitle: 'Resepy',
    description:
      'Resepy is a home for your recipes. Save them in seconds, cook from big easy-to-read steps, and share them with the people you feed.',
    path: '/',
    body: `
<section class="hero">
  <div class="wrap">
    <div>
      <span class="pill pill-soon">Coming soon to iPhone and Android</span>
      <h1>Recipes are made to be shared.</h1>
      <p class="lede">Keep every recipe you love in one place, cook from it with messy hands, and pass it on with a single link.</p>
      ${storeButtons()}
      <p class="note">Free to use. No ads between you and dinner.</p>
    </div>
    <div class="phone" role="img" aria-label="Illustration of the Resepy library screen">
      <div class="screen">
        <div class="bar"><img src="/img/resepy-wordmark.svg" alt=""><span></span></div>
        <div class="search">Search recipes, ingredients, tags</div>
        <div class="grid">
          ${card('shakshuka', 'Grandma\'s shakshuka', '35 min · Easy')}
          ${card('turkey', 'Roast turkey dinner', '3 h · Medium')}
          ${card('lemon-cake', 'Lemon cake', '1 h · Medium')}
          ${card('soup', 'Noodle soup', '45 min · Easy')}
          ${card('mezze', 'Mezze platter', '40 min · Easy')}
          ${card('pasta', 'Tomato pasta', '15 min · Easy')}
        </div>
      </div>
    </div>
  </div>
</section>

<section class="block" id="features">
  <div class="wrap">
    <div class="section-head">
      <h2>Everything a recipe needs, nothing it doesn't</h2>
      <p>No life stories before the ingredients. Just your recipes, ready when you're hungry.</p>
    </div>
    <div class="features">
      ${feature(icons.book, 'Save it your way', 'Type a recipe in, paste an ingredient list and let Resepy split it, add photos of every step. Drafts save themselves.')}
      ${feature(icons.sparkles, 'Import in seconds', 'Paste a link or snap a photo of a cookbook page, and we\'ll type it up for you, minus the blog story.', true)}
      ${feature(icons.timer, 'Cooking mode', 'One step at a time in big type you can read from across the counter. Timers, ticked-off ingredients, and a screen that stays awake.')}
      ${feature(icons.search, 'Find it fast', 'Search by title, ingredient, tag or note. Your library works offline, so the wifi in the kitchen corner doesn\'t matter.')}
      ${feature(icons.users, 'Cook as a family', 'Share a cookbook with your household. Everyone adds, edits and cooks from the same recipes.')}
      ${feature(icons.share, 'Share anywhere', 'Send a recipe to a friend in Resepy, or share a link over WhatsApp, Messages or email. They don\'t even need the app to take a peek.')}
    </div>
  </div>
</section>

<section class="block" id="sharing">
  <div class="wrap">
    <div class="share-band">
      <div>
        <h2>One link. Dinner sorted.</h2>
        <p>Every Resepy recipe can be shared as a link. Friends with the app jump straight to the full recipe. Everyone else gets a tasty preview and a way to cook it.</p>
        <p>Your recipes are private until you say otherwise, and you can switch a link off at any time.</p>
      </div>
      <div class="link-card" aria-hidden="true">
        <div class="ph"><img src="/img/food/shakshuka.jpg" alt="" loading="lazy" width="760" height="320"></div>
        <div class="txt"><b>Grandma's shakshuka</b><span>resepy.com · 35 min · Serves 4</span></div>
      </div>
    </div>
  </div>
</section>

<section class="block cta" id="get">
  <div class="wrap">
    <h2>Your future favorites are waiting.</h2>
    <p>Resepy is coming to the App Store and Google Play soon.</p>
    ${storeButtons()}
  </div>
</section>`,
  });
