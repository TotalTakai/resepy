import { config } from '../config.js';
import { page } from '../layout.js';

const mail = (a) => `<a href="mailto:${a}">${a}</a>`;
const q = (summary, answer) => `<details><summary>${summary}</summary><p>${answer}</p></details>`;

export const support = () =>
  page({
    title: 'Help and contact · Resepy',
    description: 'Answers to common questions about Resepy, and how to reach us.',
    path: '/support/',
    body: `
<article class="wrap doc">
  <h1>Help and contact</h1>
  <p>Stuck on something? We're happy to help. Write to ${mail(config.supportEmail)} and a real person will get back to you, usually within two working days.</p>
  <div class="callout">
    <p><strong>Tell us a little more</strong> and we can help faster: your phone model, the app version (Profile, then Settings), and what you tapped just before things went wrong.</p>
  </div>

  <h2>Common questions</h2>
  ${q('Is Resepy free?', 'Yes. Saving, organizing, cooking and sharing recipes are free. Resepy Plus is an optional subscription for extras such as smart import from a link or a photo.')}
  ${q('Who can see my recipes?', 'Only you, unless you share them. Every recipe starts private. You can share one by link, send it to someone in Resepy, add it to a shared cookbook, or make it public on your profile.')}
  ${q('Someone sent me a link but I don\'t have the app.', 'The link shows a preview of the recipe in your browser. Install Resepy from the App Store or Google Play and sign in, and the full recipe opens for you.')}
  ${q('How do I stop sharing a link?', 'Open the recipe, tap Share, and turn the link off. Anyone who opens it afterwards sees that the recipe is no longer shared.')}
  ${q('Can I use Resepy without internet?', 'Yes. Your library is saved on your phone, so you can read and cook from your recipes offline. Changes sync when you\'re back online.')}
  ${q('I deleted a recipe by mistake.', 'Deleted recipes stay in Recently deleted for 30 days. Open your Library and restore it from there.')}
  ${q('How do I cancel Resepy Plus?', 'Subscriptions are managed by Apple or Google. On iPhone, open Settings, tap your name, then Subscriptions. On Android, open Google Play, tap your profile, then Payments and subscriptions. You keep all your recipes after cancelling.')}
  ${q('How do I delete my account?', 'In the app, go to Profile, then Delete account. See <a href="/delete-account/">deleting your account</a> for the details, or if you can\'t sign in.')}

  <h2>Report a problem with content</h2>
  <p>To report a recipe or a profile, use Report in its menu in the app. For copyright concerns, or anything urgent, email ${mail(config.supportEmail)}.</p>

  <h2>Privacy</h2>
  <p>Read our <a href="/privacy/">privacy policy</a>, or write to ${mail(config.privacyEmail)}.</p>
</article>`,
  });
