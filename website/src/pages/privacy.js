import { config } from '../config.js';
import { page } from '../layout.js';

const mail = (a) => `<a href="mailto:${a}">${a}</a>`;
const updated = new Date(config.legalUpdated + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const privacy = () =>
  page({
    title: 'Privacy policy · Resepy',
    description: 'What Resepy collects, why, who we share it with, and how to delete your data.',
    path: '/privacy/',
    body: `
<article class="wrap doc">
  <h1>Privacy policy</h1>
  <p class="updated">Last updated ${updated}</p>

  <p>Resepy is an app for saving, cooking and sharing recipes. This policy explains what information we collect when you use the Resepy app and resepy.com, why we collect it, and the choices you have. In this policy "Resepy", "we" and "us" means ${config.operatorName}, the operator of the app, based in ${config.operatorCountry}. You can reach the operator at ${mail(config.operatorEmail)}.</p>
  <p>The short version: we collect what we need to run your account and keep your recipes safe. Your recipes are private unless you choose to share them. We don't sell your data, we don't show ads, and we don't track you across other companies' apps or websites.</p>

  <h2>What we collect</h2>
  <table>
    <thead><tr><th>Information</th><th>What it includes</th><th>Why we need it</th></tr></thead>
    <tbody>
      <tr><td>Account details</td><td>Email address, display name, username, profile photo and bio. If you sign in with Google or Apple, we receive your name and email (or Apple's private relay address) from them. We never see your Google or Apple password.</td><td>To create your account, sign you in and show your name to people you share with.</td></tr>
      <tr><td>Your recipes and cookbooks</td><td>Titles, ingredients, steps, notes, tags, photos, source links, cookbooks and who you share them with, and the dates you cooked something.</td><td>This is the app. We store it so you can reach it on any device.</td></tr>
      <tr><td>Photos</td><td>The photos you add to recipes or your profile. Photos are re-encoded on your phone before upload, which removes location and camera data.</td><td>To show your photos in your recipes.</td></tr>
      <tr><td>Social activity</td><td>People you follow, recipes you send or receive, people you block, and reports you make.</td><td>To run sharing, the Inbox, following and safety features.</td></tr>
      <tr><td>Settings</td><td>Language, measurement units and default recipe visibility.</td><td>To show the app the way you set it up.</td></tr>
      <tr><td>Device information</td><td>A push notification token, device model, operating system and app version.</td><td>To send the notifications you allow (such as cooking timers and received recipes) and to fix problems.</td></tr>
      <tr><td>Crash reports and usage</td><td>Technical details when the app crashes, and which screens and features are used.</td><td>To fix bugs and understand which features help. These are not used for advertising.</td></tr>
      <tr><td>Subscription status</td><td>Whether you have Resepy Plus, and when it renews or ends.</td><td>To unlock Plus features. Payments are handled by Apple or Google; we never see your card details.</td></tr>
      <tr><td>Smart import content</td><td>Links and photos you send to smart import, and the source of each imported recipe (the website, link or book it came from).</td><td>To turn them into a recipe for you, and to credit the original author wherever the recipe is shown.</td></tr>
      <tr><td>Reports and copyright notices</td><td>Reports you make or receive, copyright notices and replies to them, including the names and contact details in them, and what we decided.</td><td>To keep Resepy safe, handle complaints fairly and meet our legal duties.</td></tr>
    </tbody>
  </table>

  <h2>Who can see your recipes</h2>
  <ul>
    <li><strong>Private</strong> (the default): only you, and members of any cookbook you put the recipe in.</li>
    <li><strong>Public</strong>: any Resepy user, on your profile, in their feeds and in search. You can switch a recipe back to private at any time.</li>
    <li><strong>Share links</strong>: anyone with the link sees a preview on resepy.com (photo, title, your name, times, servings and the first few ingredients), and the full recipe in the app. Previews of private recipes are hidden from search engines. You can turn a link off at any time.</li>
    <li><strong>Imported recipes</strong> (from a link, a photo or scan, or a copy of someone else's recipe) can be kept private, added to cookbooks you share, or sent to people, but never made public. Wherever they're shown, they credit their source. See our <a href="/terms/">terms</a> for the details.</li>
    <li>People in a cookbook, and anyone you send a recipe or link to, can see what you shared with them, and could copy it. Only share with people you trust.</li>
  </ul>

  <h2>Who we share information with</h2>
  <p>We don't sell or rent your personal information, and we don't share it with advertisers or data brokers. We share it only with the service providers that run Resepy for us, under contracts that limit what they can do with it:</p>
  <table>
    <thead><tr><th>Provider</th><th>What they do for us</th></tr></thead>
    <tbody>
      <tr><td>Supabase</td><td>Hosts our database, sign-in and photo storage.</td></tr>
      <tr><td>Google and Apple</td><td>Sign-in (if you choose it), push notifications, and app store subscriptions.</td></tr>
      <tr><td>Expo</td><td>Delivers app updates and push notifications.</td></tr>
      <tr><td>RevenueCat</td><td>Keeps track of Resepy Plus subscriptions across your devices.</td></tr>
      <tr><td>Anthropic</td><td>Reads the link or photo you send to smart import and returns a structured recipe. It does not use this content to train its models.</td></tr>
      <tr><td>Sentry and PostHog</td><td>Crash reports and product analytics.</td></tr>
      <tr><td>Cloudflare</td><td>Hosts resepy.com and protects it from abuse.</td></tr>
    </tbody>
  </table>
  <p>If you send a copyright notice about someone's content, we pass it on to that person, including your name, so they can respond. We may also share information if the law requires it, to protect people's safety, or as part of a merger or sale of Resepy, in which case this policy will continue to apply to your information.</p>

  <h2>Where your data is stored</h2>
  <p>Our providers may process data outside your country, including in the European Union and the United States. Where the law requires it, we rely on safeguards such as the European Commission's standard contractual clauses.</p>

  <h2>How long we keep it</h2>
  <ul>
    <li>Your account and recipes are kept until you delete them.</li>
    <li>Recipes you delete go to Recently deleted for 30 days, then they're removed for good.</li>
    <li>When you delete your account, your profile, recipes, cookbooks and photos are deleted right away. Copies in our encrypted backups are overwritten within 7 days.</li>
    <li>Crash reports and analytics are kept for up to 12 months.</li>
    <li>Reports and copyright notices are kept for up to 3 years after they're closed, so we can deal with repeated problems and legal claims.</li>
    <li>If someone saved one of your public recipes before you deleted it, they keep their own copy, as the app explains when you make a recipe private.</li>
  </ul>

  <h2>Your choices and rights</h2>
  <ul>
    <li><strong>See and change your data</strong> in the app at any time.</li>
    <li><strong>Export</strong> all your recipes as a file from Profile, then Settings.</li>
    <li><strong>Delete your account</strong> in the app from Profile, then Delete account, or see <a href="/delete-account/">how to delete your account</a>.</li>
    <li><strong>Notifications</strong> can be turned off in your phone's settings.</li>
  </ul>
  <p>Depending on where you live (for example in the European Union, the United Kingdom, Israel or California), you may also have the right to access a copy of your data, correct it, restrict or object to how we use it, and take it elsewhere. Write to ${mail(config.privacyEmail)} and we'll respond within 30 days. You can also complain to your local data protection authority.</p>
  <p>Where the GDPR applies, we use your data to provide the service you signed up for (contract), to keep Resepy secure and improve it (legitimate interests), with your consent where we ask for it (such as notifications), and to meet legal duties.</p>

  <h2>Children</h2>
  <p>Resepy isn't meant for children under 13, or under 16 in the European Union, and we don't knowingly collect their information. If you think a child has created an account, contact us and we'll delete it.</p>

  <h2>Security</h2>
  <p>Data is encrypted in transit and at rest. Access rules in our database make sure private recipes can only be read by the people allowed to see them, and share links use long random codes that can't be guessed. No system is perfect, so please use a strong password and tell us at ${mail(config.supportEmail)} if you spot a problem.</p>

  <h2>resepy.com</h2>
  <p>Our website doesn't use cookies or advertising trackers. Our host, Cloudflare, processes your IP address to deliver the site and block abuse. When someone opens a share link, we count the open, without recording who opened it.</p>

  <h2>Changes to this policy</h2>
  <p>If we make important changes, we'll tell you in the app or by email before they take effect. The date at the top shows when this policy last changed.</p>

  <h2>Contact</h2>
  <p>Questions about privacy: ${mail(config.privacyEmail)}. Anything else: ${mail(config.supportEmail)}.</p>
</article>`,
  });
