# Stripe live-mode cutover — Owner runbook

Status: **prepared, not authorized or executed**. Intended account: FisherCreations `acct_1S5NhuHEiMUagmiv`. The Owner must confirm its legal identity, live access, Connect eligibility, tax decision, and bank/payout setup. Keep sandbox `acct_1S5NiGH8FszCF9JP` isolated until every preflight passes.

## Six live prices

Create and verify these live entries, then record IDs for one reviewed forward mapping migration:

| Key | Price | Type | Placeholder |
|---|---:|---|---|
| starter | $2.99 | one-time | `price_LIVE_STARTER` |
| family | $12.99 | monthly | `price_LIVE_FAMILY` |
| creator | $24.99 | monthly | `price_LIVE_CREATOR` |
| credits_small | $4.99 | one-time | `price_LIVE_CREDITS_SMALL` |
| credits_medium | $9.99 | one-time | `price_LIVE_CREDITS_MEDIUM` |
| credits_large | $19.99 | one-time | `price_LIVE_CREDITS_LARGE` |

Preserve entitlement metadata, currency, amount, interval, descriptions, images, and tax behavior. Never mix sandbox customers, subscriptions, payment records, Products, or Prices with live mode.

## Three live webhook destinations

All destinations use `https://lhpegfrbevtoppdlgrfa.supabase.co/functions/v1/stripe-webhook`.

1. **Immagined - Platform Billing** — Your account, Snapshot: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`, `transfer.created`, `transfer.reversed`.
2. **Immagined - Connected Accounts** — Connected accounts, Snapshot: `account.updated`.
3. **Immagined - Accounts v2** — Your account, Thin, Unversioned: `v2.core.account.created`, `v2.core.account.updated`, `v2.core.account.closed`, `v2.core.account[requirements].updated`, `v2.core.account[configuration.recipient].updated`, `v2.core.account[configuration.recipient].capability_status_updated`.

Stripe may include `transfer.canceled`; the current handler safely ignores unknown event types after idempotent receipt claiming.

## Secrets, Portal, and branding

Set only through secure Supabase secret entry: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, and `STRIPE_THIN_WEBHOOK_SECRET`. Keep encrypted rollback copies outside Git. Preserve `APP_URL=https://www.immagined.com` and reviewed `ALLOWED_ORIGINS`; keep the live-mode gate disabled until activation.

Configure live Customer Portal cancellation/plan-change policy and return URL `https://www.immagined.com/billing`. Set website, support, Privacy, and Terms links. Publish `support@immagined.com` only after the Owner confirms it is monitored.

## Guarded activation

1. Verify a current logical backup, deployed commit/function versions, migration history, sandbox mappings, and all commercial flags off.
2. Owner confirms live business identity, Connect eligibility, policies, tax/bank responsibilities, legal review, and support mailbox.
3. Create/verify the live catalog and three webhook destinations.
4. Apply the reviewed six-price mapping migration transactionally while flags remain off.
5. Replace four Stripe secrets and deploy `billing-checkout`, `credit-checkout`, `billing-portal`, `marketplace-checkout`, `seller-connect`, `stripe-webhook`, and affected payout functions from one verified commit.
6. Enable live mode only after account ID, price ownership, signatures, authentication, and HTTPS returns pass.
7. Test one Family subscription first. Entitlement must arise only from a signed webhook. Verify Portal, renewal state, login persistence, cancellation scheduling, and permanent credits.
8. Test one pack, then marketplace only after its separate commercial gates pass. Keep payouts/referral scheduling off.

### Owner preflight command

Copy `docs/billing/STRIPE_LIVE_PRICE_MAPPING.template.json` to a secure location outside Git and fill in the six live Price IDs. Authenticate Stripe CLI to the intended live account and Supabase CLI to the organization, then run `scripts/stripe/live-cutover-preflight.ps1`. The script verifies the exact Stripe account, production Supabase project visibility, Price ownership/live mode/amount/type, and writes reviewable forward SQL. With `-ConfigureSecrets`, it uses hidden prompts and a short-lived local temp file that is deleted in `finally`. It never enables a commercial flag, deploys code, applies SQL, or initiates a payment.

Do not run `-ConfigureSecrets` until the generated SQL, backup, webhook endpoints, rollback credentials, and deployment commit have all been reviewed.

## Rollback

Turn live/commercial gates off first. Disable suspect webhook destinations, restore saved sandbox secrets, apply a reviewed forward mapping correction, and redeploy the preceding functions/frontend. Preserve users, content, credits, ledgers, and idempotency rows. Never destructively roll back financial schema.
