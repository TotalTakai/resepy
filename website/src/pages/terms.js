import { config } from '../config.js';
import { page } from '../layout.js';

const mail = (a) => `<a href="mailto:${a}">${a}</a>`;
const updated = new Date(config.legalUpdated + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const terms = () =>
  page({
    title: 'Terms of use · Resepy',
    description: 'The rules for using Resepy: your account, your recipes, imported recipes, sharing, copyright and Resepy Plus.',
    path: '/terms/',
    body: `
<article class="wrap doc">
  <h1>Terms of use</h1>
  <p class="updated">Last updated ${updated}</p>

  <p>These terms are an agreement between you and ${config.operatorName} ("Resepy", "we", "us"; contact: ${mail(config.operatorEmail)}) for using the Resepy app and resepy.com. By creating an account or using Resepy, you agree to them. Please also read our <a href="/privacy/">privacy policy</a>.</p>

  <h2>Your account</h2>
  <ul>
    <li>You need to be at least 13 years old (16 in the European Union) to use Resepy.</li>
    <li>Keep your sign-in details safe. You're responsible for what happens in your account.</li>
    <li>Pick a username that doesn't pretend to be someone else or a brand you don't represent.</li>
    <li>You can delete your account at any time from Profile, then Delete account.</li>
  </ul>

  <h2>Your recipes stay yours</h2>
  <p>You own the recipes, photos and notes you add. To run Resepy, you give us permission to store, copy, resize, translate and display your content, only as needed to provide the app and in line with the visibility you choose: private, shared with a cookbook, sent to someone, shared by link, or public. This permission ends when you delete the content or your account, except for copies other people saved from your public recipes, and backups that are overwritten within 7 days.</p>

  <h2>Your own recipes and imported recipes</h2>
  <p>Resepy treats recipes differently depending on where they came from, so that cooks and recipe writers get credit for their work.</p>
  <ul>
    <li><strong>Your own recipes</strong> are recipes you wrote yourself in Resepy, such as your family's dishes or your own creations.</li>
    <li><strong>Imported recipes</strong> are recipes that came from somewhere else: a website or video link, a photo or scan of a cookbook, magazine or screenshot, or a copy of another Resepy user's recipe. Imported recipes keep a credit and, where there is one, a link to their source. Please don't remove or change that credit.</li>
  </ul>
  <table>
    <thead><tr><th>You can…</th><th>Your own recipes</th><th>Imported recipes</th></tr></thead>
    <tbody>
      <tr><td>Keep it in your private library</td><td>Yes</td><td>Yes</td></tr>
      <tr><td>Add it to a cookbook you share with people you invite</td><td>Yes</td><td>Yes</td></tr>
      <tr><td>Send it to someone or share it by link</td><td>Yes</td><td>Yes, always with the source credit</td></tr>
      <tr><td>Make it public on your profile, in feeds and in search</td><td>Yes</td><td>No</td></tr>
    </tbody>
  </table>
  <p>Saving a recipe for yourself is like writing it on a card for your kitchen. Publishing it for everyone is different, and only the person who wrote it should do that.</p>

  <h2>Before you make a recipe public</h2>
  <p>When you make a recipe public, you confirm that:</p>
  <ul>
    <li>You wrote the description, steps and notes yourself, in your own words, or you have the author's permission to publish them.</li>
    <li>You took the photos yourself, or you have permission to use them.</li>
    <li>It isn't copied from a cookbook, magazine, website, video or another Resepy user. A list of ingredients on its own is usually fine, but the way a recipe is written and its photos belong to their author.</li>
  </ul>
  <p>If a recipe was inspired by someone else's, it's kind to say so in the notes. Credit doesn't replace permission, though: a copied recipe with a credit is still copied.</p>

  <h2>Smart import</h2>
  <ul>
    <li>Use smart import only for recipes you're allowed to see, one at a time, for your own cooking. Don't use it to copy websites or cookbooks in bulk, or with bots or scripts.</li>
    <li>Smart import is done by AI and can get quantities, steps, temperatures or allergens wrong. Check an imported recipe against its source before you cook it, especially for allergies. Nutrition figures, where shown, are estimates.</li>
    <li>Recipe writers can ask us to stop importing from their website by writing to ${mail(config.supportEmail)}.</li>
  </ul>

  <h2>Other people's recipes on Resepy</h2>
  <ul>
    <li>When you save someone else's public recipe, you can cook from it, keep it in your library and add it to your cookbooks, but not republish it as your own. If you make a copy to edit, the copy counts as an imported recipe.</li>
    <li>Recipes shared with you in a cookbook or by link are for you to cook from. Please don't post them elsewhere.</li>
  </ul>

  <h2>Copyright complaints</h2>
  <p>We respect the work of recipe writers, food photographers and publishers. If you think something on Resepy infringes your copyright, email ${mail(config.supportEmail)} with the subject "Copyright notice" and include:</p>
  <ul>
    <li>Your name and contact details, and the name of the rights holder if you act for someone else.</li>
    <li>What work you think was copied, such as a link to your recipe or the book and page.</li>
    <li>A link to the content on Resepy, or the share link or username where you saw it.</li>
    <li>A statement that you believe in good faith that the use isn't authorised, and that the information in your notice is accurate and you're the rights holder or authorised to act for them.</li>
    <li>Your physical or electronic signature.</li>
  </ul>
  <p>We review notices promptly, usually within a few working days, and remove or restrict access to content that infringes. We tell the person who posted it and pass on the notice, including the complainant's name. If you think your content was removed by mistake, reply to our message and explain why; we'll review it and can restore content if the complaint wasn't valid or isn't pursued. We close the accounts of people who repeatedly post infringing content. Please don't send notices that you know to be false: in some countries that can make you liable for damages.</p>

  <h2>How we moderate content</h2>
  <p>We review content when someone reports it, when we receive a legal notice, or when automated checks flag abuse such as spam. Depending on how serious it is, we may make a recipe private, remove it, limit sharing, or suspend an account. When we act on your content, we tell you what we did and why, unless the law or someone's safety prevents it, and you can ask us to look again by replying to that message.</p>

  <h2>Things not to do</h2>
  <p>Don't use Resepy to post anything illegal, hateful, harassing, sexually explicit or misleading; to spam people; to collect other users' data; or to break, overload or reverse-engineer the service. We may remove content or suspend accounts that break these rules. Content you post is your responsibility, and if it causes a legal claim against us, for example for copyright, you agree to help us deal with it and cover the costs the claim causes us, to the extent the law allows. You can report a recipe or a profile from its menu in the app, and block anyone.</p>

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
  <p>Recipes on Resepy come from users and from smart import, and we don't check them. Check ingredients for allergies and dietary needs, cook food safely, and use your judgment with knives, heat and timers. Resepy doesn't provide medical or nutritional advice.</p>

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
