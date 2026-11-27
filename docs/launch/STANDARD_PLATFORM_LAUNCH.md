# Standard platform production launch

Status: prepared, not executed. Living Storybooks and every commercial feature remain disabled until a separately approved activation.

## Deployment sequence

1. Confirm production target `lhpegfrbevtoppdlgrfa`, take a recoverable database backup, record the current Vercel commit and deployed function versions, and verify all commercial flags are OFF.
2. Dry-run and apply only the pending migrations in order: `20260827000000_prelaunch_billing_character_archival.sql`, `20260828000000_living_storybooks_foundation.sql`, and `20260829000000_launch_readiness_corrections.sql`. Migration 28 is additive and disabled by default; it creates no worker, public offer, or provider call.
3. Verify migration history, RLS, grants, pricing rows, archived-character behavior, and that premium/commercial settings remain OFF.
4. Deploy `billing-checkout`, `credit-checkout`, `stripe-webhook`, and `story-ai`; then deploy `referral-rewards-runner`. Do not schedule the runner or enable referral rewards yet.
5. Configure `REFERRAL_REWARDS_CRON_SECRET` as a generated Supabase secret. After referral activation is separately approved, create a daily Supabase Cron invocation of `https://lhpegfrbevtoppdlgrfa.supabase.co/functions/v1/referral-rewards-runner` with that value in `x-cron-secret`. Use a retrying schedule/monitor, alert on non-2xx, and retain the existing database row locks and unique grant request IDs for recovery and idempotency.
6. Push the reviewed commit to `main`, wait for Vercel Ready, then smoke-test login, free publishing, story creation without generation, Reader, Community Shelf, Billing UI, Admin controls, and signed/unsigned webhook boundaries. Do not make AI calls.
7. Run controlled Stripe test-mode acceptance separately. Enable only the single feature under test, then restore it to OFF.

Rollback/mitigation: turn all commercial flags OFF first; disable the referral schedule; restore the preceding Edge Function/frontend versions; do not drop additive tables or columns. Repair database defects with a reviewed forward migration. Preserve webhook idempotency rows and financial ledgers.

## Live Stripe cutover checklist

Do not reuse sandbox keys, webhook secrets, customer IDs, subscription IDs, connected accounts, or Price IDs. Keep `STRIPE_LIVE_MODE` absent/disabled until the entire checklist and controlled live acceptance are approved.

### Live catalog mapping

Create/verify these six objects in the intended live Connect platform account, then transactionally map the resulting live Price IDs. Never copy the sandbox IDs.

| Database target | Live product | Amount | Live Price ID |
|---|---|---:|---|
| `credit_products.starter` | Starter | $2.99 one time | `price_LIVE_STARTER` |
| `billing_plans.family` | Family | $12.99/month | `price_LIVE_FAMILY` |
| `billing_plans.creator` | Creator | $24.99/month | `price_LIVE_CREATOR` |
| `credit_products.credits_small` | Small credit pack | $4.99 one time | `price_LIVE_CREDITS_SMALL` |
| `credit_products.credits_medium` | Medium credit pack | $9.99 one time | `price_LIVE_CREDITS_MEDIUM` |
| `credit_products.credits_large` | Large credit pack | $19.99 one time | `price_LIVE_CREDITS_LARGE` |

Verify currency USD, active state, tax behavior, recurring interval, metadata keys, allowances, page limits, and one-time/subscription semantics before updating Supabase. The placeholders above are not valid Stripe IDs.

### Secrets

- `STRIPE_SECRET_KEY`: restricted live platform key with only the required Billing, Checkout, Customer, Connect, Transfer, Refund/read, and webhook-related permissions.
- `STRIPE_WEBHOOK_SECRET`: live platform snapshot destination.
- `STRIPE_CONNECT_WEBHOOK_SECRET`: live connected-account snapshot destination.
- `STRIPE_THIN_WEBHOOK_SECRET`: live Accounts v2 thin-event destination.
- `AFFILIATE_CLICK_SALT`: retain the existing private random value; do not rotate during cutover without an attribution plan.
- `REFERRAL_REWARDS_CRON_SECRET`: independent random scheduler secret.
- `STRIPE_LIVE_MODE=enabled`: set only at the final approved activation boundary.

### Webhook destinations

All three point to `https://lhpegfrbevtoppdlgrfa.supabase.co/functions/v1/stripe-webhook` and use different signing secrets.

1. **Platform / your account / Snapshot**: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`, `transfer.created`, and `transfer.reversed`. Stripe may add `transfer.canceled`; current code safely verifies, idempotently claims, and ignores it without changing financial state.
2. **Connected accounts / Snapshot**: `account.updated`.
3. **Platform / Thin / unversioned Accounts v2**: `v2.core.account.created`, `v2.core.account.updated`, `v2.core.account.closed`, `v2.core.account[requirements].updated`, `v2.core.account[configuration.recipient].updated`, and `v2.core.account[configuration.recipient].capability_status_updated`.

Test invalid signatures, duplicate delivery, delayed/out-of-order delivery, and endpoint 2xx responses before activation. Disable the old account's webhook destinations before accepting live traffic through the new account so old events cannot mutate new mappings.

### Customer, portal, and activation controls

- Stripe objects are account/mode scoped. Preserve Supabase users, books, characters, balances, and internal history, but quarantine/clear only stale sandbox `stripe_customers` and `subscriptions` mappings through an approved transactional reconciliation. Never submit sandbox IDs to live Stripe.
- Configure the live Customer Portal with Family/Creator switch rules, cancellation behavior, invoice history, payment-method updates, return URL `https://www.mystorybookai.online/billing`, and only the live Prices above.
- Complete business identity, bank account, support/contact, statement descriptor, tax decision, refund/terms/privacy policies, Connect platform profile, seller onboarding, transfer capability, and negative-balance responsibility review.
- Activate required policy versions first. Paid selling requires `marketplace_seller`; affiliate commissions require `affiliate`; customer rewards require `customer_referral`. Sandbox mode is not a database activation blocker.
- Keep author payouts, affiliate payouts, referrals, paid selling, personalization selling, print ordering, and Living Storybooks OFF. Enable and verify one program at a time only after its controlled live test and Owner audit entry.
