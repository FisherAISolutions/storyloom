# Immagined owner operations

## Safe defaults

Keep paid selling, author/affiliate payouts, commissions, referral rewards, Living Storybooks, and print fulfillment off until each acceptance gate passes. Commercial settings require an Owner reason and active policy version; prerequisite failures must remain visible.

## Daily launch review

Check Supabase function errors and database/storage/egress quotas, Vercel usage, Stripe webhook failures, entitlement denials, AI Economics unpriced rows/spend, disputes/refunds, moderation reports, and the monitored support inbox. No automatic hosting upgrade is assumed.

## Refunds, disputes, and ledgers

Confirm the signed event received 2xx and reversed only the matching purchase/credit/earning/commission. Preserve unrelated permanent credits. Never act on client-supplied payment IDs or manually edit ledgers/idempotency rows.

## Authors and affiliates

Approve only reviewed identities. Sellers require current terms and active transfer capability. Observe hold/minimum rules and reconcile Stripe transfer IDs before marking paid. Affiliate approval/rates/attribution/reversals are separate from author earnings. Automated payouts remain off.

Activate programs independently in Admin, always recording a reason:

1. Activate the applicable policy version.
2. Enable marketplace selling; verify one controlled purchase/refund before enabling author earnings.
3. Enable author earnings; keep author transfers disabled until the 30-day hold and payout review pass.
4. Enable affiliate commissions only after affiliate policy approval; affiliate payouts remain a separate manual gate.
5. Enable customer referrals only after its policy and fraud review; scheduling the reward runner is a separate approval.

Changing a default rate affects future records only. Never rewrite historical author earnings or affiliate commission snapshots. Review author earnings, affiliate balances, reversals, holds, and payout items in Admin before approving any payout. Confirm the connected account still has active transfers capability and record the Stripe transfer ID through the existing reconciliation flow.

## Moderation and emergency stop

Disable the affected commercial flag first, preserve evidence/ledgers, and hide only the affected public listing. Disable a webhook/function only if necessary. Keep login, private libraries, and safe free functionality available.

For a payment emergency: disable marketplace selling, subscription/pack checkout UI if implicated, and the affected Stripe webhook destination. Do not delete purchases or webhook rows. Refund from Stripe, allow the signed event to drive reversal, then verify only the matching entitlement/earning/commission changed.

## AI costs

Costs are estimates from provider usage. Unpriced means unknown, not free. On unexpected spend: disable paid fallback, reduce Owner caps, and pause the affected generation path before changing prices or quotas.

## Referral runner

The runner uses a private cron secret and a locked, idempotent, service-role-only RPC. Scheduling remains off. When separately approved, add monitored retries and verify duplicate requests cannot double-grant.

To schedule it after approval, store the cron secret only in the scheduler and Supabase secrets, call `referral-rewards-runner` on the approved cadence, and alert on non-2xx results. Run one manual invocation, repeat it, and confirm the second invocation grants nothing before enabling the schedule.

## Support mailbox

After confirming `support@immagined.com` exists and is monitored, set Vercel production variables `VITE_SUPPORT_EMAIL=support@immagined.com` and `VITE_SUPPORT_EMAIL_VERIFIED=true`, redeploy, and test the mail link. Until then keep verification false.

In Vercel: open the existing Immagined project, Settings > Environment Variables, update both variables for **Production**, save, then redeploy the latest successful production deployment. No code or Supabase change is required.

## Rollback and recovery

For a failed frontend release, redeploy the preceding known-good Vercel deployment. For Edge Functions, deploy the preceding committed function source. For database defects, keep the site/function gate off and use a reviewed forward corrective migration; never reset production or destructively edit financial history. Restore the database backup only into a separate recovery project/database first, document the recovery point, and obtain explicit approval before any production restore.

Monitor AI spend in Admin AI Economics and the provider dashboard; unknown/unpriced usage is not free. Monitor Supabase Database, Storage, uncached/cached egress, Auth, and Edge Function usage in the organization dashboard, with alerts below quota limits.
