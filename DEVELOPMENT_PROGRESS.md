# Immagined Development Progress

> Update this document at the end of each milestone, not after every small code change. Record only verified results and distinguish local implementation from production deployment.

## Approval preparation — not released

- Local policy draft includes deletion, retained records, external copies and support@immagined.com. Confirm mailbox and backup practices before approval. The existing affiliate lines are included in main. Next priority after approved release: finish that system without replaying successful events.

- Keep GPT Image 2; migration does not switch existing settings. Staff-only Cloudflare priority. Existing Owner role only for platform moderation. No production role, billing or data changes. Policy wording and release approval pending.
- Offline Starter checkout and invoice replay coverage; invoice badge storage runs outside the required billing path. No live events, no backfill. Print enhancement remains a plan only.

## Owner image selection and customer reviews — local only

- Owner-approved Sunburst illustration and corrected reference edit. No additional API calls. Saved model controls routing and estimates, with request holds, explicit fallback controls and no automatic OpenAI retry. Keep private photos out of testing; multipart compatibility does not certify retention.
- Homepage uses published reviews only. Adults can submit without buying, manage feedback via Billing, and report policy issues. Moderators review all ratings before publication. No seeded reviews. Badge requires live payment evidence, never credits alone.
- Local validation: 115 focused tests, ESLint, Vite build, disposable PostgreSQL fixtures and network-blocked Chromium with mocked services. Await policy approval and separate release authorization. See docs/PLATFORM_REVIEWS_APPROVAL.md. No remote migrations, payment configuration changes or deployment.

## Previous milestone

The Immagined parent-platform rebrand is deployed. Final prelaunch corrections and the disabled Living Storybooks foundation are being integrated on top of that production baseline. MyStorybook AI remains the existing children's book studio; all premium and commercial activation controls remain disabled.

## Git state

- Production branch: `main`
- Deployed Admin release commit: `1efb31b`
- Admin implementation commit: `5afb4c2 feat: add secure admin control center`
- Documentation initialization commit: `1b49a23 docs: add project progress and feature roadmap`
- Baseline on `main`: `cac2571 fix: resolve Supabase JWT gateway blocking AI requests`

## Recently completed

- Reconciled the two production Creator subscription IDs directly against Connect sandbox `acct_1S5NiGH8FszCF9JP`; both are active test-mode objects. The older canceled Family ID is absent from both test and live mode in original account `acct_1S5NhuHEiMUagmiv` and from the current sandbox, confirming it is a stale database reference rather than a verifiable Stripe object.
- Corrected the pending prelaunch billing cleanup so legacy records receive no implicit test default. Exact Subscription IDs are classified first, unknown objects fail closed, and the exact stale subscription is preserved as `legacy_unverified` in the immutable archive and excluded from rollback. Active runtime modes remain restricted to test and live.
- Rehearsed the corrected forward migration and rollback against the isolated restored PostgreSQL clone. Test customers, Creator subscriptions, credit grants, Checkout history, and webhook history restored; the stale legacy subscription remained archived as designed. Focused contract tests passed. No production migration, deployment, secret change, or payment occurred.

- Deployed the Immagined wordmark, navy/purple platform identity, responsive homepage hierarchy, favicon, page titles, canonical/social metadata, manifest, robots, and sitemap while retaining MyStorybook AI studio and plan naming.
- Verified 21 focused branding, authentication-boundary, and billing-contract tests, ESLint, the production build, and the responsive rendered homepage. Vercel reported the production deployment successful.
- Removed public navigation to disabled affiliate/referral programs and guarded the support address behind an explicit verified-mailbox flag. No Stripe product, price, database, Edge Function, secret, customer content, or commercial activation setting changed.
- Verified the existing Stripe sandbox test customer remains on Creator through December 27, 2026 with period-end cancellation, no remaining downgrade schedule, all recent webhook events successful, and permanent purchased balances of 22 story/275 image credits. The existing test subscription was not changed.
- Corrected Billing visibility for complimentary balances, totals, expiration, tester allowance usage, cancellation, and scheduled plan changes. Checkout confirmation now waits for webhook-backed fulfillment and duplicate subscription Checkout is server-serialized/idempotent.
- Added owner-only, audited complimentary-credit form controls and safe character-library archival that preserves existing books, snapshots, and private assets. Restored `/author/dashboard` compatibility using the existing authenticated Author Dashboard.
- Improved the Interactive Reader with a 1.05-second two-phase page surface turn, midpoint content swap, narration-after-turn synchronization, remembered natural voice selection, and optional reduced-motion-safe cinematic drift.
- Added a forward-only, disabled-by-default Living Storybooks foundation: private purchase/book/page-media/job ledgers, idempotent provider/callback keys, retries/leases/cost fields, owner-only audited controls, provider-neutral adapters, and a mock provider. No worker, provider credentials, checkout, public demo, or paid generation is active.
- Added a dated provider review using official OpenAI, ElevenLabs, fal, and Runway sources. Video cost envelopes are documented; Azure pricing, privacy/legal review, final providers, and customer prices remain approval blockers.

- Created dedicated confirmed staging Auth identities for an Author and Buyer through the supported Supabase Auth Admin API. Both retain the ordinary `user` profile role; no Owner/Admin privilege was assigned.
- Created four clearly marked staging fixtures with canonical private artwork: a free published book, paid preview book, personalization-enabled paid book, and private book. Page ownership, Character Bible snapshots, World Bible/location/scene continuity, and Community relationships were verified.
- Authenticated staging API rehearsal passed login/logout, author ownership, cross-user RLS denial, free full-book delivery, paid two-page preview limits, private-book exclusion, empty unverified Buyer Library, purchase-gated personalization, and private Storage isolation.
- Seventy-two focused Community, marketplace, personalization, Reader, print, payment-lifecycle, and security regressions passed. ESLint and the production build passed. No payment, paid AI call, production change, or payment-function deployment occurred.

- Applied and verified migration `20260824000000_stripe_marketplace_payment_lifecycle.sql` on staging only. Staging now records all 23 migrations, database lint is clean, the risk ledger is RLS-protected with no browser grants, and financial functions execute only for `service_role`.
- Corrected a `community-public` list-response parenthesis error exposed by Supabase's staging bundler, deployed function version 1 to staging with gateway JWT verification disabled as intended for public delivery, and verified anonymous listing, 401 Buyer Library denial, and 404 unknown-book behavior.
- Prepared an isolated local frontend preview using only staging Supabase URL/key material. The Community marketplace rendered successfully and protected purchases redirected anonymous users to login. Ninety-six focused regressions, ESLint, and the production build passed without payments or paid AI calls.

- Added a forward-only Stripe marketplace lifecycle migration that stores trusted Charge IDs, records idempotent/out-of-order refund, dispute, and early-fraud-warning events, revokes only the exactly matched marketplace entitlement, and preserves dependent personalized content for possible restoration.
- Added paid-only asynchronous Checkout fulfillment/failure handling, authoritative subscription resynchronization after failed invoices, and dynamic Stripe payment methods without changing subscription checkout authority.
- Coordinated marketplace author-earnings and affiliate-commission reversals through service-role-only database functions. No client-provided payment identifier can grant or revoke access.
- Focused payment, marketplace, personalization, affiliate, subscription, Community, and security contract checks passed locally. No migration was applied, no Checkout Session/payment was created, and no Stripe or production configuration changed.

- Corrected the pending personalization migration with an ownership-aware `story_characters(user_id,id)` unique key. This is safe because `id` is already the primary key and `user_id` is non-null; it adds no data rewrite or behavioral change to Character/World Bibles.
- Applied staging-only migrations `20260822000000_marketplace_personalization.sql` and `20260823000000_print_fulfillment_foundation.sql` to `wbrjyytwpnpxcwrvtnhv`. Remote history, generated table relationships, public-schema lint, and anonymous denial for all new tables/helpers were verified. No production database was changed.
- Linked paid personalized editions to the exact qualifying marketplace purchase and made active entitlement authoritative across story/page/world/character RLS, Buyer Library, Reader/API access, and private `story-images` Storage policies. Refunds and disputes preserve private content while denying access; a legitimate repurchase can restore it.
- Replaced restrictive personalization/marketplace/print provenance foreign keys with deletion-safe anonymization or snapshots, preserving attribution and financial records without blocking source-book, character, personalized-story, or account deletion. Private signed media URLs are now limited to 60 seconds to bound already-issued URL access after revocation.
- Before staging application, verified migrations `20260822000000` and `20260823000000` were pending in both known environments, so the unapplied files were corrected rather than adding a forward corrective migration. They are now applied only to staging and remain pending in production.
- Preserved the Repaint/Supabase JWT gateway fix. Production `story-ai` was previously verified at version 26 with in-function user authentication retained.
- Implemented locally: staff roles, one-time Owner bootstrap, protected Admin Control Center, user search, constrained role management, audited/idempotent complimentary credits, cost-capped staff AI testing, and administrative audit records.
- Added focused authorization and service-contract tests.
- Milestone verification completed before commit: 84 tests passed, lint passed, and the production build passed. Final authorization/idempotency hardening also passed its focused tests and lint checks.
- Kept `.supabase-staging-validation/` ignored and outside Git.
- Applied migration `20260818000000` to staging project `wbrjyytwpnpxcwrvtnhv` only.
- Verified in staging that all five admin tables exist with RLS, authenticated users have no direct table writes, privileged RPC grants are scoped correctly, Owner bootstrap is denied to browser roles, the last-Owner trigger exists, internal plans are excluded from public plans, and migration history records version `20260818000000`.
- Verified failed behavioral tests rolled back completely: no synthetic users or promotional grants remain.
- Confirmed production migration history remains unchanged; version `20260818000000` is not applied in production.
- Added forward-only migration `20260818010000_fix_admin_entitlement_period_qualification.sql`, explicitly qualifying `admin_ai_test_usage` period columns.
- Applied both Admin Control Center migrations to staging and verified their migration history.
- Focused staging tests passed for Owner dashboard access, role escalation denial, audit-table write denial, complimentary-credit idempotency, Tester isolation, staff allowance consumption, monthly spending limits, last-Owner protection, and existing Family customer entitlements.
- A real two-session concurrency test passed: one 25-cent reservation succeeded and the simultaneous competing reservation was rejected with `ENTITLEMENT_LIMIT`.
- Verified all synthetic staging users, grants, and test-usage rows were removed or transactionally rolled back.
- Production preflight confirmed target `lhpegfrbevtoppdlgrfa`, prerequisite schema compatibility, no conflicting admin tables, no incompatible profile roles, and exactly migrations `20260818000000` and `20260818010000` pending.
- Production backup attempt stopped safely before migrations: Supabase CLI `db dump` requires Docker or Podman, and neither is installed or available on PATH. The resulting `schema.sql` is empty and is not a valid backup.
- The user explicitly accepted the no-backup risk for this additive release. Production target `lhpegfrbevtoppdlgrfa` was reconfirmed, both migration files matched their staging-tested SQL after line-ending normalization, and destructive-statement checks found no table/data deletion or content/Storage mutations.
- Applied production migrations `20260818000000_admin_control_center.sql` and `20260818010000_fix_admin_entitlement_period_qualification.sql` in order.
- Production read-only verification passed for migration history, five RLS-enabled admin tables, browser write denial, admin RPC grants, service-role AI entitlement execution, Owner-bootstrap restrictions, customer-entitlement delegation, qualified period references, last-Owner protection, internal-plan filtering, and intact stories/pages/characters tables.
- Confirmed no Owner account has been activated and no frontend or Edge Function deployment occurred.
- The user activated the intended existing account through `assign_initial_owner()` and verified `public.profiles.role = 'owner'`.
- Frontend release verification passed 67 focused admin, authentication, billing, RLS, Storage, story-generation, and Repaint contract tests.
- Production Vite build passed with the Admin Control Center bundle included.
- Fast-forwarded the verified release to `main` and pushed commit `1efb31b`; GitHub reported the Vercel production deployment successful.
- Verified `https://www.mystorybookai.online/admin` loads for the authenticated Owner with admin navigation, operational metrics, user management, staff testing controls, subscription visibility, and the initial Owner audit entry.
- Verified an existing regular-user identity receives `ADMIN_REQUIRED` from the production Admin Control Center RPC inside a read-only rolled-back transaction.
- No migration was reapplied, no Edge Function was redeployed, and no credits, roles, paid AI calls, Stripe actions, stories, or customer records were changed during smoke testing.

## Work in progress

- Migrations `20260827000000_prelaunch_billing_character_archival.sql` and `20260828000000_living_storybooks_foundation.sql` are local and unapplied. They require database validation and explicit production approval.
- AI Economics can safely price the deployed `gpt-5.6-sol` only through its temporary November 30, 2026 official promotional rate. Exact `gpt-image-2` per-operation cost cannot be represented safely from the current aggregated usage schema, so image/book margins remain intentionally unconfigured rather than fabricated.
- Living Storybooks still requires an approved provider/model, child-data/privacy and commercial-terms review, durable worker/callback deployment, exact pricing, Stripe premium Checkout/refund wiring, signed private playback delivery, and an owner-approved synthetic-to-paid quality test plan.

- Production database and Edge Function cutover to Connect-enabled Stripe sandbox `acct_1S5NiGH8FszCF9JP` is complete: migration `20260826000000` is applied; the six Family/Creator/Starter/credit-pack Price mappings are updated; the obsolete customer mapping was removed while its canceled subscription audit row was preserved; and `marketplace-checkout`, `seller-connect`, `payout-transfer`, and `stripe-webhook` are deployed. All commercial, referral, and payout flags remain disabled pending controlled test-mode acceptance.

- Added a separate owner-only print-preparation workflow without changing the existing A4 PDF export. It supports configurable trim/binding planning profiles, bleed-aware interior proofs, effective-DPI inspection, page-count checks, missing-image handling, and explicit wrap-cover/provider-template blockers. Exports are visibly labeled `PRINT-PROOF-NOT-PROVIDER-READY`.
- Added a provider-neutral print adapter contract, bounded retry rules, itemized quote math, legal order-state transitions, and a forward-only service-authoritative fulfillment ledger with buyer read-only RLS, quote/payment gates, provider/webhook idempotency fields, status history, tracking, cancellation, refund, failure, and reprint states.
- Added an owner-only print-order status page. No shipping address is stored before a secure checkout/provider workflow exists, and no product, quote, payment, provider call, or order was created.
- Documented current official Lulu and Bookvault prepress/API requirements and open provider-selection inputs. Provider selection and all live pricing remain unresolved pending exact quotes, templates, credentials, and physical samples.
- Print-focused ownership, privacy, pricing, state-machine, idempotency, refund/cancellation, personalized-copy, and existing PDF regression checks passed within a 66-test focused suite. Full lint and the production build also passed.
- Implemented optional author-controlled personalization per published book, with existing listings defaulting off and customization limited to an approved story character and author-selected name, appearance, and clothing fields.
- Implemented an authenticated buyer workflow that requires active purchase entitlement for paid books, shows an image-credit estimate, requires explicit confirmation, and creates an idempotent private buyer-owned copy without copying source image paths.
- Personalized copies clone immutable Character Bible snapshots, World Bible locations/scenes, and appearance transitions; illustration generation uses the existing metered `generate-page-image` path and can resume missing pages without regenerating completed pages.
- Added personalized editions to the Buyer Library and existing owner-only Interactive Reader route. Original author attribution is retained. Focused marketplace/personalization, billing, security, continuity, and reader checks passed (59 tests); focused lint and the production build passed. No AI request was made.
- Completed local Interactive Reader Phase 2 hardening: serialized rapid navigation, synchronized cancellation/restart of narration, nearby authorized-image preloading, missing-media fallbacks, improved opening/closing/fullscreen behavior, browser voice selection, and reliable audio controls. Added backward-compatible optional page-media adapters for cached narration audio/timing metadata and visible-page-only animation with static fallback; no generation, pricing, schema, or paid API work was added.
- Completed the local Interactive Storybook Reader milestone on `codex/interactive-storybook-reader`: realistic hardcover/opening and page-turn presentation, desktop spreads, mobile pages, fullscreen bedtime mode, keyboard/swipe/button navigation, local reading-position resume, browser speech narration with sentence highlighting and automatic advancement, and accessible reduced-motion/fallback behavior. Owner books use authenticated RLS/Storage paths; marketplace readers receive only the existing server-authorized purchased/free/preview payload. Deployment remains pending.
- Completed the local marketplace visual-experience milestone: curved featured/new-book carousel with keyboard, swipe, responsive and reduced-motion support; searchable/filterable Community Shelf; redesigned access-aware book detail/preview experience; and polished author storefront catalogs. Existing entitlement, purchase, affiliate, earnings, and moderation paths are unchanged. Focused marketplace/community tests, lint, and the production build passed; deployment remains pending.
- Added a local forward-only Community Shelf marketplace migration with paid listings defaulting off, author profiles, checkout claims, buyer purchases, and author earnings kept separate from affiliate commissions.
- Added local preview-only public delivery for paid books, active-purchase full access, author storefronts/dashboard, and server-priced one-time Stripe Checkout.
- Added a Buyer Library backed by durable database purchase entitlements, plus retained buyer access when a seller unlists a book. Moderation, refunds, and chargebacks still revoke access.
- Added Owner-only Admin controls for the prospective default author earnings amount. Existing listing snapshots and recorded earnings are not changed retroactively.
- Extended the verified Stripe webhook path to grant purchases idempotently and revoke access/author earnings on refunds or chargebacks. Actual author payouts remain disabled.
- Applied affiliate migration `20260820000000`, marketplace migration `20260821000000`, and corrective migration `20260821010000` to staging only. Remote PostgreSQL lint reports no schema errors.
- Focused Community, marketplace, billing, affiliate, Admin, and security validation passed: 52 tests. Changed frontend files passed focused lint with no errors, and the production build passed.
- Applied production migration `20260820000000_affiliate_referral_program.sql`, configured a private `AFFILIATE_CLICK_SALT`, and deployed `affiliate-public`, `billing-checkout`, and `stripe-webhook`. Automated affiliate payouts remain disabled.
- Affiliate release validation passed 31 focused affiliate, billing, and security tests. The migration contains no destructive data operations and production dry-run selected only version `20260820000000`.
- Pushed affiliate production commit `46ee725`; Vercel succeeded, production schema lint passed, live affiliate/Admin bundles loaded, billing remained authentication-protected, and unsigned webhooks remained rejected.
- Migrations `20260818000000` and `20260818010000` are applied and verified in staging and production.
- The Admin Control Center frontend is deployed on production `main`.
- Added a local OpenAI/Cloudflare image-provider architecture, capability-aware routing, UTC daily request/neuron/spend caps, provider health/quota events, server-only configuration, and request idempotency.
- Added local Owner controls for OpenAI Only, Free First, and Manual Provider modes. Defaults remain OpenAI Only; Cloudflare is disabled and paid fallback is disabled.
- Official Cloudflare pricing indicates a 10,000-neuron free daily allocation resetting at 00:00 UTC. Estimated 1024px capacity is about 173 FLUX.1 Schnell (4-step), 95 FLUX.2 Klein 4B, 7 Klein 9B, or 3 Leonardo 20-step images per day.
- Applied migration `20260819000000_multi_provider_image_generation.sql` only to `storyloom-staging` (`wbrjyytwpnpxcwrvtnhv`) after an exact-hash comparison and one-migration dry run.
- Verified staging migration history, all four provider tables with RLS, zero authenticated table-write grants, anonymous RPC denial, authenticated admin RPC grants, service-role-only event recording, Owner/model guards, three existing public plans, and the existing `reserve_ai_entitlement` function.
- Verified safe defaults in staging: OpenAI Only, Cloudflare disabled, paid fallback disabled, and a 10,000-neuron Cloudflare ceiling. No image provider was called.
- Configured `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as staging-only Supabase secrets without committing plaintext credentials.
- Deployed staging `story-ai` version 1 with gateway `verify_jwt=false` while retaining mandatory in-function `auth.getUser(token)` authentication; an unauthenticated smoke request returned `401 AUTH_REQUIRED` before provider access.
- Applied only `20260819000000_multi_provider_image_generation.sql` to production project `lhpegfrbevtoppdlgrfa` and verified migration history, RLS, browser write denial, Owner-only controls, provider model guards, and service-role event logging.
- Verified production provider defaults: OpenAI Only, Cloudflare disabled, and paid fallback disabled.
- Deployed only the updated production `story-ai` Edge Function (version 28). Gateway JWT verification remains disabled by design, while mandatory in-function `auth.getUser(token)` authentication was verified with an unauthenticated `401 AUTH_REQUIRED` response.
- Fast-forwarded and pushed production `main` through commit `df99544`; GitHub/Vercel reported a successful production deployment.
- Verified the live home, `/admin`, and `/billing` routes return HTTP 200. The unchanged billing checkout function rejects unauthenticated access with HTTP 401. No image generation or Stripe payment was invoked.

## Known bugs and blockers

- `www.immagined.com` is not yet present in the production Edge Function `ALLOWED_ORIGINS`; preflights currently fail closed. Apply the four-origin configuration in `docs/launch/IMMAGINED_REBRAND.md`, update Supabase Auth URLs, and verify callbacks before treating the new domain as fully operational. The existing `www.mystorybookai.online` origin remains accepted.
- The monitored Immagined support mailbox is not yet confirmed. Keep `VITE_SUPPORT_EMAIL_VERIFIED=false` until it exists.

- Frontend merge/Vercel deployment and authenticated Stripe test-mode acceptance remain to complete the current cutover. Real payments, live mode, commercial selling, and payouts remain disabled.

- Staging has no Stripe API key or webhook signing secret, so `marketplace-checkout` and `stripe-webhook` were intentionally not deployed there. Payment-function rehearsal requires isolated Stripe test/sandbox credentials and required test webhook events.
- Staging now has dedicated Author and Buyer test identities, but no authorized Owner. Owner/Admin UI testing remains blocked until the user identifies a specific staging account for `assign_initial_owner()` or another approved role-assignment path. Browser-authenticated UI testing was not claimed because no user-shareable test password was created; equivalent authenticated API/RLS checks and focused UI contracts pass.
- Migration `20260824000000_stripe_marketplace_payment_lifecycle.sql` and the updated payment functions are deployed. Controlled delivery verification remains for async payment, failed-invoice, dispute/refund, and early-fraud-warning events.

- Generated page art is currently 1024px; at an 8.5-inch square trim plus bleed it is only about 117 effective DPI, below the 300 PPI professional target. A separately approved high-resolution generation/upscaling strategy is required before these books can be certified print-ready.
- Personalization and print migrations passed staging validation; production rollout remains blocked on explicit approval and the existing backup/recovery decision.
- Print fulfillment requires provider selection, verified product/page-count rules, generated wrap-cover templates, live quote integration, secure address collection, payment authorization, signed provider events, and physical sample approval. The new print migration and UI remain local only.
- No remaining database blocker was found in focused staging validation.
- No outstanding Admin Control Center deployment blocker is known.
- This release proceeded under an explicit no-backup risk waiver; recoverable logical backup capability remains an operational gap to address before higher-risk or customer-data migrations.
- Stripe account mode and recent webhook delivery success still require confirmation in the Stripe Dashboard.
- The Starter plan does not currently have a checkout price mapping.
- Later roadmap features remain unimplemented unless explicitly marked complete in `FEATURE_ROADMAP.md`.
- Cloudflare credentials are configured only in staging; production Cloudflare remains disabled and no provider call has been made.
- Cloudflare FLUX commercial output use is supported by BFL developer terms, subject to input consent/usage restrictions. Leonardo commercial terms still need legal/contract verification before enabling its models.
- Staging has no Owner profile, so Owner UI behavior cannot be smoke-tested until an intended staging account is explicitly assigned; database guards and grants are verified.
- The repository is not linked to a Vercel preview project and no Vercel CLI is installed; preview environment variables must be configured before a staging frontend can be safely deployed without pointing at production.

## Architectural decisions

- Supabase Auth is the identity boundary; PostgreSQL RLS and private Storage policies remain authoritative.
- Staff roles are separate from future affiliate, author, and seller status.
- Owner/Admin/Tester AI access uses server-side, audited, cost-capped entitlement reservations rather than fake Stripe subscriptions.
- Promotional credits are server-authoritative, audited, idempotent, and separate from paid subscription state.
- OpenAI calls remain in the authenticated `story-ai` Edge Function.
- Stripe billing remains based on hosted Checkout/Portal, verified webhooks, and server-authoritative entitlement synchronization.
- Staging is an optional risk-reduction tool rather than a mandatory development gate. Releases use focused safety checks, tests proportional to the change, and explicit approval before production migrations, pushes, or deployments.

## Required configuration and deployment steps

1. Add a verified backup/recovery mechanism before future higher-risk migrations.
2. Confirm Stripe mode, price mappings, and webhook deliveries separately before billing changes.
3. Before granting staff roles or promotional credits, use the deployed audited controls and preserve least privilege.
4. Keep production in OpenAI Only mode with Cloudflare and paid fallback disabled until a separately approved provider test and configuration change.

Rollback plan: take a fresh logical production backup before migrations; keep the new frontend undeployed until database checks pass; use a reviewed forward corrective migration for database defects rather than destructive rollback; if the frontend release fails, redeploy the preceding Vercel commit. Do not bootstrap an Owner until the database checks pass.

## Next recommended task

Merge the verified release to `main`, confirm Vercel is Ready, then run controlled authenticated Stripe sandbox acceptance tests. Keep live mode, Connect payouts, automated affiliate payouts, commercial selling, and print fulfillment disabled.

## Milestone: standard-platform launch readiness corrections (local)

- Commercial activation now surfaces the exact inactive-policy prerequisite and confirms successful saves. Sandbox/test mode does not itself block activation; seller, affiliate, and referral policy gates remain authoritative.
- Added a secret-authenticated, service-role-only referral reward runner. Existing row locks and unique request IDs provide concurrency safety and duplicate prevention; scheduling remains inactive until the cron secret and schedule are explicitly configured.
- AI usage now records provider-reported text input, image input, cached input, and image output tokens separately when supplied. Missing fields remain NULL. Effective-dated official text-model pricing is configured for `gpt-5.6-sol` and its `gpt-6.2-sol` successor without changing the deployed model; unavailable image pricing continues to return an unpriced result rather than an invented cost.
- Reader turns use a dedicated curved sheet with perspective, changing curvature, depth, and directional shadows across the existing 1.05-second transition. Reduced-motion behavior remains unchanged; final device/browser visual acceptance remains a release smoke test.
- Living Storybooks remains disabled by default with no public purchase UI, worker, provider call, or infrastructure activation.
- Focused launch, commercial lifecycle, reader, and disabled-premium validation passed. Production migration, function deployment, push, and activation remain pending Owner approval.

## Milestone: marketplace, affiliate, referral, and payout completion (local)

- Added a forward-only, disabled-by-default commercial migration for seller eligibility, author and affiliate payout ledgers, customer referrals, policy acceptance, fraud-review flags, and prospective 80/20 marketplace economics.
- Added hosted Stripe Connect onboarding for Express-style recipient accounts and an Owner-approved author transfer workflow. Direct bank-payout creation and automated affiliate payouts remain disabled.
- Expanded affiliate accounting to recurring tax-exclusive subscription commissions with immutable rate/month snapshots, hold periods, reversals, and payout-ready balances.
- Added a separate customer referral program with non-stackable attribution, delayed promotional-credit rewards, reversal/debt handling, and referral dashboards.
- Added Owner commercial controls, policy activation gates, payout review/export, seller financial views, and draft program policies. All programs default off and require explicit activation after legal, tax, and Stripe readiness review.
- Focused marketplace, affiliate, entitlement, personalization, and Stripe lifecycle contracts pass (54 tests). ESLint and the production build pass.
- Work is local to `codex/marketplace-affiliate-completion`; no migration, deployment, live Stripe mutation, payment, transfer, payout, or paid AI call was made.
- Targeted Connect validation confirmed sandbox `acct_1S5NiGH8FszCF9JP` supports Accounts v2 recipient accounts, Express Dashboard configuration, hosted onboarding, and transfer-capability retrieval. One synthetic test recipient was created; it remains restricted pending onboarding. The existing active test recipient reports active transfer capability.
- Corrected the Accounts v2 integration to provide a country, request include-dependent recipient state, interpret v2 requirements, and create Dashboard Account Links. The original billing catalog in `acct_1S5NhuHEiMUagmiv` remains untouched; Supabase mappings have not been changed.
- Copied and field-verified the six approved test products and Prices from `acct_1S5NhuHEiMUagmiv` into Connect-enabled sandbox `acct_1S5NiGH8FszCF9JP`. The credential-free migration script is idempotent, the complete Price mapping is documented, and Supabase/webhook cutover steps are prepared but unapplied.
- Corrected Accounts v2 hosted onboarding configuration, Express Dashboard login links, thin-event object resolution, independent Connect/thin webhook signing secrets, held-balance release, and idempotent transfer-ledger reconciliation. Sixteen focused Connect/payment lifecycle contracts and focused lint pass.
- Production remains unchanged. A production dry run selects only migration `20260826000000`; read-only OpenAPI checks confirmed all prerequisite tables, columns, and RPCs. A logical schema dump was unavailable because Docker/Podman is not installed.

## Milestone: final launch billing (local)

- Implemented the final Free, one-time Starter, Family, and Creator catalog plus permanent Small/Medium/Large packs in two forward-only migrations.
- Added server-authoritative feature gates, monthly-first transactional reservations, FIFO purchased balances, cancellation carryover, failed-operation restoration, once-per-account Starter, and refund/dispute debt controls.
- Added authenticated one-time credit Checkout and idempotent paid/async webhook fulfillment; test Stripe Price IDs remain intentionally unset.
- Hardened image generation with stable page request IDs, server-side canonical page persistence, provider-completed tracking, replay protection, explicit reconciliation, and non-silent entitlement finalization.
- Set prospective marketplace economics to an Owner-configurable 80% author share after processing fees and excluding tax; historical earnings remain unchanged and payouts remain disabled.
- Updated pricing, billing balances, Admin economics, and Stripe/entitlement documentation. Physical checkout remains disabled and marked Coming Soon.
- Production migrations, functions, Stripe configuration, and frontend deployment remain unperformed pending explicit release approval.

## Milestone: final launch completion (December 3, 2026)

- Verified production is current through migration `20261203000000_ai_usage_pricing_accuracy.sql`.
- Added accurate effective-dated `gpt-5.6-sol` cached/non-cached token rates and `gpt-image-2` text-input, image-input, and image-output token rates. The estimator remains fail-closed when usage or pricing is incomplete.
- Focused billing, entitlement, marketplace, affiliate, referral, security, premium-disabled, and egress regression validation passed (110 tests). No paid API, payment, transfer, payout, feature activation, or customer-data mutation occurred.
- Updated AI Economics, live Stripe cutover, production checklist, and Owner operations documentation. Live Stripe and commercial programs remain disabled.
- Created and catalog-verified a current production custom-format logical backup at `C:\storyloom-backups\final-launch-2026-12-03\storyloom-final-launch.dump` (774,227 bytes), with a separate restore catalog. The migration initially hit a view-column ordering error, rolled back transactionally, was corrected, then applied successfully. Production database lint is clean.

Release commit `64d654a` was pushed to production `main`; Vercel completed successfully. Public Immagined trust/community routes return 200, protected billing/marketplace/seller/referral functions reject anonymous requests with 401, and unsigned Stripe webhooks reject with 400. No Edge Function redeployment was required for this pricing-only correction. Owner-only live Stripe, legal/support, and commercial activation actions remain separate.

## Milestone: owner-operated technical handoff (December 4, 2026)

- Fully restored the December 3 custom-format production backup into a disposable local PostgreSQL 19 database, after creating only the Supabase roles and `extensions.pgcrypto` dependency required by the archive. Restore completed with `--exit-on-error`; 103 tables, 122 functions, 41 RLS policies, 118 foreign keys, and representative Auth/content/Storage/billing rows were present. Production and staging were not modified.
- Ran actual Stripe sandbox test-clock lifecycles in Connect sandbox `acct_1S5NiGH8FszCF9JP`: Family renewal produced a paid cycle invoice, period-end cancellation reached `canceled`, a failing renewal reached `past_due` with an open attempted invoice, and a scheduled Creator-to-Family downgrade changed the subscription price at the phase boundary. Disposable test clocks were deleted afterward.
- Resent the same renewal webhook event twice to the configured platform destination to exercise webhook replay handling. Existing focused contracts cover the database claim/idempotency path; direct production row inspection was not completed during this handoff.
- Completed an actual sandbox Connect financial-rail check: a $2 test charge funded an $0.80 transfer to the existing transfer-capable recipient and the full transfer was reversed. No live funds or payouts were used.
- Added a guarded live Stripe preflight script, live Price mapping template, expanded Owner operations runbook, and a sequential owner launch checklist. The preflight verifies account/project/Price identity, can set four secrets through hidden prompts, and cannot apply SQL, deploy code, activate features, or initiate payments.
- Commercial programs, referral scheduling, Living Storybooks, print fulfillment, live mode, and real payouts remain disabled. End-to-end app marketplace/affiliate/referral acceptance with real sandbox Checkout identities remains pending Owner-controlled test accounts and explicit temporary feature activation.

## Milestone: AI cost accounting and generation reliability correction (local)

- Confirmed the deployed GPT Image pricing row used Batch rates even though `story-ai` uses synchronous Standard image endpoints. A pending forward-only migration corrects GPT-Image-2 Standard modality rates and makes Admin provider totals, AI Economics, spending controls, and tester-budget reconciliation share the detailed token estimator.
- Removed the independent `$0.04` OpenAI provider estimate. Successful requests without sufficient provider usage remain explicitly unpriced; actual OpenAI charges, complimentary-token discounts, and live revenue remain `NULL` unless supplied by an authoritative source.
- AI Economics now separates complete, incomplete, and failed initial books and derives maximum-under-quota costs and margins from existing plan allowances without changing plans or credits.
- Added refresh-safe request IDs and completed-output replay for repaint, cover, and character generation. This prevents duplicate provider calls and duplicate credit deductions after browser refresh when durable output was already saved.
- Provider errors now use safe status classes and log only status, endpoint class, and provider request ID. Focused cost/recovery tests pass (43/43); ESLint and the production build pass. Migration, function/frontend deployment, commit, and production data remain unchanged pending approval.

## Milestone: reversible prelaunch test-billing cleanup (local)

- Added a pending forward-only cleanup that archives the approved Stripe test customer, subscription, checkout, purchased-credit, and webhook rows before removing their active associations. The archive is RLS-protected with no browser grants; users, content, AI history, complimentary grants, staff limits, catalog prices, and commercial settings are untouched.
- Customer mappings are now mode-scoped, a server-only webhook cutoff ignores historical deliveries before they can be claimed, and switching Stripe modes fails while active subscriptions or purchased credits remain.
- Owner/Admin/Tester creation eligibility remains independent through the existing staff-test and complimentary-credit paths. `STRIPE_LIVE_MODE` and every commercial program remain disabled.
- The forward migration and executable rollback were successfully rehearsed against an isolated clone of the restored database with archived/restored counts matching. Forty-six focused billing/security tests and ESLint pass. Production remains unchanged pending explicit approval and a read-only Stripe-object ownership check against the deployed Stripe account.
