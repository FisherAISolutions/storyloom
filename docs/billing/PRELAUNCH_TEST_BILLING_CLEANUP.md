# Prelaunch test billing cleanup

Status: prepared and locally validated; not applied to production.

Migration `20261212000000_prelaunch_test_billing_cleanup.sql` archives the six approved test-billing tables as JSONB, removes their active associations, and advances a server-only webhook cutoff. It does not modify Auth users, profiles, stories, characters, media, AI usage, complimentary grants, staff limits, catalog prices, plan allowances, commercial settings, or AI models.

## Required preflight

1. Confirm the linked Supabase project is `lhpegfrbevtoppdlgrfa`.
2. Verify the three approved legacy Subscription IDs against their originating accounts. The deleted/stale Stripe reference `sub_1U2M77HEiMUagmivB6G40OLK` is classified only as `legacy_unverified`; the two `H8FszCF9JP` Creator subscriptions are verified sandbox test records. Any additional Subscription aborts with `UNKNOWN_SUBSCRIPTION_ENVIRONMENT`.
3. Confirm the database counts still match the approved counts and that `purchased_credit_reservations`, reserved customer entitlements, and reserved staff usage are zero.
4. Confirm all six configured Price IDs are unchanged.
5. Confirm paid selling, commissions, referrals, transfers, payouts, and premium programs remain disabled.
6. Dry-run the migration and stop if any other migration is pending.

The migration does not assign a default environment to existing rows. It first classifies exact verified subscriptions, derives Customer mode from those subscriptions or owner-verified sandbox credit grants, and aborts on any unknown Customer. It fails transactionally for unknown subscriptions/customers, any other legacy record, an unapproved live record, purchased-credit reservations, or AI reservations. The exact canceled stale subscription is preserved in the immutable archive with `stripe_mode='legacy_unverified'`; it is never mislabeled as test or live. After cleanup, active runtime constraints permit only `test` and `live`.

## Rollback procedure

Rollback restores only the most recent cleanup archive. Run it only while Stripe remains in test mode, commercial programs remain disabled, and no new billing rows have been created after cleanup.

Use the reviewed executable `scripts/billing/rollback-prelaunch-test-billing-cleanup.sql`. It restores only records classified as test plus environment-neutral Checkout/webhook history. The stale legacy subscription deliberately remains in the immutable archive, preventing a deleted Stripe reference from re-entering the active test-mode billing tables. After rollback, compare restored test counts with the archive grouped by `stripe_mode`, verify the preserved `legacy_unverified` archive row, verify staff/complimentary eligibility, and keep old Stripe webhook destinations disabled until the event cutoff is reviewed.

## Future live cutover

Do not change `billing_runtime_environment.stripe_mode` directly until the live Stripe account, restricted key, three live webhook secrets, and six live Prices are verified. The mode-switch trigger rejects a switch while active test subscriptions or purchased credits remain. `STRIPE_LIVE_MODE` stays disabled for this cleanup.
