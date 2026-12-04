# Immagined owner operations

## Safe defaults

Keep paid selling, author/affiliate payouts, commissions, referral rewards, Living Storybooks, and print fulfillment off until each acceptance gate passes. Commercial settings require an Owner reason and active policy version; prerequisite failures must remain visible.

## Daily launch review

Check Supabase function errors and database/storage/egress quotas, Vercel usage, Stripe webhook failures, entitlement denials, AI Economics unpriced rows/spend, disputes/refunds, moderation reports, and the monitored support inbox. No automatic hosting upgrade is assumed.

## Refunds, disputes, and ledgers

Confirm the signed event received 2xx and reversed only the matching purchase/credit/earning/commission. Preserve unrelated permanent credits. Never act on client-supplied payment IDs or manually edit ledgers/idempotency rows.

## Authors and affiliates

Approve only reviewed identities. Sellers require current terms and active transfer capability. Observe hold/minimum rules and reconcile Stripe transfer IDs before marking paid. Affiliate approval/rates/attribution/reversals are separate from author earnings. Automated payouts remain off.

## Moderation and emergency stop

Disable the affected commercial flag first, preserve evidence/ledgers, and hide only the affected public listing. Disable a webhook/function only if necessary. Keep login, private libraries, and safe free functionality available.

## AI costs

Costs are estimates from provider usage. Unpriced means unknown, not free. On unexpected spend: disable paid fallback, reduce Owner caps, and pause the affected generation path before changing prices or quotas.

## Referral runner

The runner uses a private cron secret and a locked, idempotent, service-role-only RPC. Scheduling remains off. When separately approved, add monitored retries and verify duplicate requests cannot double-grant.

## Support mailbox

After confirming `support@immagined.com` exists and is monitored, set Vercel production variables `VITE_SUPPORT_EMAIL=support@immagined.com` and `VITE_SUPPORT_EMAIL_VERIFIED=true`, redeploy, and test the mail link. Until then keep verification false.
