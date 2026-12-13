import { config } from '../config.js';
import { page } from '../layout.js';

const mail = (a, subject) => `<a href="mailto:${a}?subject=${encodeURIComponent(subject)}">${a}</a>`;

// Google Play requires a web page that explains how to request account and data deletion.
export const deleteAccount = () =>
  page({
    title: 'Delete your Resepy account',
    description: 'How to delete your Resepy account and all your data, in the app or by email.',
    path: '/delete-account/',
    body: `
<article class="wrap doc">
  <h1>Delete your Resepy account</h1>
  <p>You can delete your Resepy account and all of its data at any time. This can't be undone, so if you'd like to keep your recipes, export them first from the app's settings.</p>

  <h2>In the app</h2>
  <ol class="steps-list">
    <li>Open Resepy and tap <strong>Profile</strong>.</li>
    <li>Tap <strong>Delete account</strong>.</li>
    <li>Confirm. Your account is deleted straight away and you're signed out.</li>
  </ol>

  <h2>Without the app</h2>
  <p>If you've removed the app or can't sign in, email ${mail(config.privacyEmail, 'Delete my Resepy account')} from the email address on your account, with the subject "Delete my Resepy account". If you signed in with Apple and hid your email, tell us your username instead. We'll confirm the request is yours and delete the account within 30 days, usually much sooner.</p>

  <h2>What gets deleted</h2>
  <ul>
    <li>Your profile: name, username, photo, bio and settings.</li>
    <li>Every recipe and cookbook you created, with all their photos.</li>
    <li>Your saved recipes, cooking history, follows, blocks, Inbox and share links. Your share links stop working.</li>
    <li>Your sign-in details.</li>
  </ul>

  <h2>What stays, and for how long</h2>
  <ul>
    <li>Encrypted backups are overwritten within 7 days.</li>
    <li>People who saved one of your public recipes keep their own copy.</li>
    <li>Reports you made about other content may be kept, without your name, for up to 12 months to keep Resepy safe.</li>
    <li>Crash reports and analytics are not linked to your account after deletion and expire within 12 months.</li>
  </ul>

  <div class="callout warn">
    <p><strong>Resepy Plus subscribers:</strong> deleting your account doesn't cancel your subscription. Cancel it in your App Store or Google Play subscription settings so you aren't charged again.</p>
  </div>

  <p style="margin-top:24px">Questions? Write to ${mail(config.supportEmail, 'Account deletion')}. See our <a href="/privacy/">privacy policy</a> for more.</p>
</article>`,
  });
