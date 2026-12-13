import { config } from '../config.js';
import { page } from '../layout.js';

const mail = (a) => `<a href="mailto:${a}">${a}</a>`;
const updated = new Date(config.legalUpdated + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const terms = () =>
  page({
    title: 'Terms of use · Resepy',
    description: 'The rules for using Resepy: your account, your recipes, sharing, and Resepy Plus.',
    path: '/terms/',
    body: `
<article class="wrap doc">
  <h1>Terms of use</h1>
  <p class="updated">Last updated ${updated}</p>

  <p>These terms are an agreement between you and ${config.operatorName} ("Resepy", "we", "us") for using the Resepy app and resepy.com. By creating an account or using Resepy, you agree to them. Please also read our <a href="/privacy/">privacy policy</a>.</p>

  <h2>Your account</h2>
  <ul>
    <li>You need to be at least 13 years old (16 in the European Union) to use Resepy.</li>
    <li>Keep your sign-in details safe. You're responsible for what happens in your account.</li>
    <li>Pick a username that doesn't pretend to be someone else or a brand you don't represent.</li>
    <li>You can delete your account at any time from Profile, then Delete account.</li>
  </ul>

  <h2>Your recipes stay yours</h2>
  <p>You own the recipes, photos and notes you add. To run Resepy, you give us permission to store, copy, resize, translate and display your content, only as needed to provide the app and in line with the visibility you choose: private, shared with a cookbook, shared by link, or public. This permission ends when you delete the content or your account, except for copies other people saved from your public recipes, and backups that are overwritten within 7 days.</p>

  <h2>Sharing and other people's recipes</h2>
  <ul>
    <li>Only make public, or share, content you have the right to share. Recipes imported from other websites stay private and keep a link to their source.</li>
    <li>When you save someone else's public recipe, you can cook from it and keep it in your library, but not republish it as your own.</li>
    <li>If you think content on Resepy infringes your copyright, write to ${mail(config.supportEmail)} with a link to it and we'll look into it promptly.</li>
  </ul>

  <h2>Things not to do</h2>
  <p>Don't use Resepy to post anything illegal, hateful, harassing, sexually explicit or misleading; to spam people; to collect other users' data; or to break, overload or reverse-engineer the service. We may remove content or suspend accounts that break these rules. You can report a recipe or a profile from its menu in the app, and block anyone.</p>

  <h2>Resepy Plus</h2>
  <ul>
    <li>Resepy is free. Resepy Plus is an optional subscription that unlocks extra tools such as smart import.</li>
    <li>Plus is billed by Apple or Google through your app store account, at the price shown before you buy. It renews automatically until you cancel.</li>
    <li>Cancel at least 24 hours before the renewal date in your App Store or Google Play subscription settings. Deleting the app or your account doesn't cancel a subscription.</li>
    <li>Refunds are handled by Apple or Google under their policies.</li>
    <li>If you cancel, you keep every recipe you made, including imported ones. Only the Plus tools lock again.</li>
    <li>AI features have a fair-use limit, shown in the app, to keep Plus affordable for everyone.</li>
  </ul>

  <h2>Cooking is on you</h2>
  <p>Recipes on Resepy come from users and from smart import, which can make mistakes. Check ingredients for allergies and dietary needs, cook food safely, and use your judgment with knives, heat and timers. Resepy doesn't provide medical or nutritional advice.</p>

  <h2>The service</h2>
  <p>We work hard to keep Resepy running and your recipes safe, but we provide it "as is" and can't promise it will always be available or free of errors. We may change, add or remove features. If we ever shut Resepy down, we'll give you at least 30 days' notice and a way to export your recipes.</p>
  <p>To the extent the law allows, we're not liable for indirect or consequential losses, and our total liability to you is limited to the amount you paid us in the 12 months before the claim, or $50 if that is more. Nothing in these terms limits rights you have under consumer protection laws that can't be waived.</p>

  <h2>Ending your use</h2>
  <p>You can stop using Resepy and delete your account at any time. We may suspend or close accounts that seriously or repeatedly break these terms, and we'll tell you why unless the law or safety prevents it.</p>

  <h2>Changes and law</h2>
  <p>If we change these terms in an important way, we'll let you know in the app or by email before the change applies. These terms are governed by the laws of ${config.operatorCountry}, without limiting the protection given to you by the laws of the country where you live.</p>

  <h2>Contact</h2>
  <p>${mail(config.supportEmail)}</p>
</article>`,
  });
