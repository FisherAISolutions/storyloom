# Immagined rebrand operations

Immagined is the parent platform. MyStorybook AI remains the current children’s book creation studio. The GitHub repository, Supabase project, Vercel project, database keys, Stripe products, Stripe Prices, entitlements, and stored customer content remain unchanged.

## Supabase dashboard

1. Set **Authentication → URL Configuration → Site URL** to `https://www.immagined.com`.
2. Add these exact redirect destinations:
   - `https://immagined.com/auth/callback`
   - `https://www.immagined.com/auth/callback`
   - `https://mystorybookai.online/auth/callback`
   - `https://www.mystorybookai.online/auth/callback`
   - `https://immagined.com/reset-password`
   - `https://www.immagined.com/reset-password`
   - `https://mystorybookai.online/reset-password`
   - `https://www.mystorybookai.online/reset-password`
3. Keep intentional localhost redirects for local development only.
4. Update Auth email sender/template display branding to **Immagined** while preserving template actions and legal text. Ensure confirmation, invitation, magic-link, email-change, and recovery links use `{{ .ConfirmationURL }}` rather than a hardcoded host.
5. At the approved secret-change boundary, set `APP_URL=https://www.immagined.com` and set `ALLOWED_ORIGINS` to the four exact HTTPS origins. Do not use `*` and do not change Stripe/OpenAI credentials.

The application already derives registration, Google login, password-reset, and callback URLs from `window.location.origin`; the redirect allowlist is therefore required for all four origins. Checkout and Customer Portal use the server-side `APP_URL` as their safe return origin.

## Vercel and DNS

- Keep all four domains attached to the existing Vercel project with automatic HTTPS.
- Make `www.immagined.com` the canonical application URL in metadata and search tools.
- Do not configure domain redirects yet. Both apex and `www` hosts must serve the app during transition.
- After deployment verify `/`, `/login`, `/register`, `/auth/callback`, `/reset-password`, `/pricing`, `/community`, `/privacy`, `/terms`, `/robots.txt`, and `/sitemap.xml` on both Immagined hosts and at least `/`, `/login`, and `/reset-password` on both legacy hosts.

## Stripe Dashboard branding — sandbox first

Do not change products, Prices, tax behavior, metadata, customer IDs, subscriptions, webhook destinations, keys, or sandbox/live mode.

In **Settings → Business → Branding** for the existing sandbox account:

1. Business/display name: `Immagined`.
2. Public website: `https://www.immagined.com`.
3. Brand icon: the Immagined square mark from `public/favicon.svg` exported to Stripe’s required raster dimensions.
4. Logo/wordmark: `immagined.` on a transparent background.
5. Primary brand color: `#5B32D6`.
6. Accent/background dark color where supported: `#11152F`.
7. Checkout and Customer Portal return links: `https://www.immagined.com/billing`.
8. Customer-facing statement descriptor and abbreviated descriptor: review with the legal business name and Stripe’s descriptor rules before changing; do not invent or change it automatically.
9. Support email and phone: leave unchanged/unpublished until the owner confirms monitored contact channels.
10. Support URL: `https://www.immagined.com/support`; Privacy URL: `https://www.immagined.com/privacy`; Terms URL: `https://www.immagined.com/terms`.
11. Customer Portal heading/product presentation may say `Immagined · MyStorybook AI`, while the six existing product and Price objects remain unchanged.
12. Send/test sandbox receipts, invoices, Checkout, and Portal screens before copying branding to live mode. Live mode remains disabled until separately approved.

## Product availability language

The public site may describe MyStorybook AI creation, private libraries, free Community Shelf publishing, reading, editing, and existing subscription credits. Do not advertise paid marketplace selling, author/affiliate payouts, referral rewards, printing, premium narration/video, AuthorForge, ColorForge, or Living Storybooks as available until their independent activation gates and acceptance checks pass. The official `Create. Publish. Sell. Earn.` message is reserved for commercial activation; the current public slogan is `Turn imagination into opportunity.`
