# Production environment

Replace every example value before launch. Never commit the real values.

## Frontend host (public browser configuration)

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE
VITE_SUPPORT_EMAIL=
VITE_SUPPORT_EMAIL_VERIFIED=false
VITE_GOOGLE_AUTH_ENABLED=false
```

All `VITE_*` values are included in the browser bundle. The Supabase publishable key is intentionally public and is constrained by Auth, grants, and RLS. Keep `VITE_SUPPORT_EMAIL` unset and `VITE_SUPPORT_EMAIL_VERIFIED=false` until the owner confirms an actively monitored mailbox; then set the address and change the flag to `true`. Set `VITE_GOOGLE_AUTH_ENABLED=true` only after Google sign-in is configured and tested for every supported production domain. Do not put OpenAI, Stripe secret, webhook secret, or Supabase service-role credentials in frontend variables.

## Supabase Edge Function secrets (server only)

Required:

```dotenv
OPENAI_API_KEY=REPLACE
STRIPE_SECRET_KEY=sk_live_REPLACE
STRIPE_WEBHOOK_SECRET=whsec_REPLACE
APP_URL=https://www.immagined.com
ALLOWED_ORIGINS=https://immagined.com,https://www.immagined.com,https://mystorybookai.online,https://www.mystorybookai.online
STRIPE_LIVE_MODE=enabled
```

`APP_URL` must be one exact origin with no path or trailing slash. Production billing requires HTTPS and fails closed when this value is absent or malformed. `ALLOWED_ORIGINS` is a comma-separated list of exact origins; do not use `*`. Add an intentional preview origin only while it is needed, and never let a preview deployment use live Stripe secrets.

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to hosted functions. Confirm they exist, but do not copy them into the frontend host. Optional server-only model overrides are `OPENAI_TEXT_MODEL`, `OPENAI_VISION_MODEL`, and `OPENAI_IMAGE_MODEL`; leave them unset to preserve the tested models.

During Stripe test mode, keep `STRIPE_LIVE_MODE` unset and use `sk_test_...`, the test webhook secret, test Price IDs, and a non-production test deployment. Never combine test and live identifiers.

## Supabase Auth URLs

- Site URL: `https://www.immagined.com`
- Add `/auth/callback` and `/reset-password` exact redirect URLs for `https://immagined.com`, `https://www.immagined.com`, `https://mystorybookai.online`, and `https://www.mystorybookai.online`.
- Keep local redirects only for deliberate local development.
- If Google sign-in is enabled, configure its provider credentials and the Supabase provider callback shown in the dashboard; test it on the production domain.

## Supabase email templates

In Supabase Dashboard, review the confirmation, invitation, magic-link, email-change, and password-recovery templates. Use **Immagined** as the platform sender/display brand and refer to **MyStorybook AI** only when the message concerns that studio. Confirm generated links return to `https://www.immagined.com`. This repository does not modify hosted email templates automatically.

## Frontend domain

Keep `immagined.com`, `www.immagined.com`, `mystorybookai.online`, and `www.mystorybookai.online` connected to the same production frontend project with valid HTTPS. Use `https://www.immagined.com` as the canonical origin. Do not redirect or disconnect either legacy domain without separate approval. The repository's `vercel.json` supplies the SPA fallback for direct route navigation.

## Secret verification

After `npm run build`, scan `dist/` for the names and real values of all server secrets. The names `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` must not occur. Also inspect the frontend host's environment-variable list for accidental `VITE_` secret names.
