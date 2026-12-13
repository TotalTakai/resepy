import { page } from '../layout.js';

export const notFound = () =>
  page({
    title: 'Page not found · Resepy',
    description: 'This page could not be found.',
    path: '/404',
    noindex: true,
    body: `
<div class="wrap gone">
  <img src="/img/resepy-symbol.svg" alt="">
  <h1>Hmm, that page didn't cook.</h1>
  <p>It may have moved, or the link has a typo.</p>
  <a class="btn btn-primary" href="/">Go to the home page</a>
</div>`,
  });
