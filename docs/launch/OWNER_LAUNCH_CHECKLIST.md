# Immagined owner launch checklist

Follow this sequence. Do not skip the backup, identity, price, webhook, or policy gates.

1. Confirm `support@immagined.com` receives mail. Set Vercel Production variables `VITE_SUPPORT_EMAIL` and `VITE_SUPPORT_EMAIL_VERIFIED=true`, then redeploy and test the footer/support links.
2. Confirm the latest production database backup and restore catalog are stored outside Git. Periodically rehearse restoration into a disposable PostgreSQL database.
3. Finish Stripe live business verification, Connect eligibility, bank/payout setup, tax decision, Customer Portal configuration, and live branding.
4. Create the six approved live Prices and three live webhook destinations from `STRIPE_LIVE_CUTOVER.md`. Save signing secrets in an encrypted password manager.
5. Copy `STRIPE_LIVE_PRICE_MAPPING.template.json` outside Git, enter the six live Price IDs, authenticate both CLIs, and run:

   ```powershell
   .\scripts\stripe\live-cutover-preflight.ps1 `
     -ExpectedAccountId acct_YOUR_LIVE_ACCOUNT `
     -PriceMappingPath C:\secure\immagined-live-prices.json
   ```

6. Review the generated SQL, convert it into a new timestamped forward migration, take a fresh backup, and apply only that reviewed migration.
7. Run the preflight again with `-ConfigureSecrets`. It prompts invisibly and cannot enable commercial features. Deploy the approved billing, marketplace, Connect, and webhook functions from one verified commit.
8. Keep all commercial flags off. Test one live Family subscription owned by the business; verify signed-webhook entitlement, Portal return, renewal/cancellation state, and permanent-credit isolation. Refund it if appropriate.
9. Test one live credit pack. Confirm one idempotent grant and correct refund behavior.
10. Activate current policy versions. Enable paid marketplace selling only, test one controlled sale/refund, then separately enable author earnings. Keep transfers/payouts manual until reconciliation is proven.
11. Enable affiliate commissions only after affiliate policy/legal approval and a controlled attribution/renewal/refund test. Enable customer referrals only after its policy, fraud controls, and runner monitoring are approved.
12. Leave automated payouts, referral scheduling, Living Storybooks, and print fulfillment off until their separate acceptance gates pass.
13. Monitor Stripe delivery failures, Supabase logs/usage/egress, Vercel usage, AI Economics unpriced/spend rows, disputes, moderation, and support daily during launch week.

Emergency: first disable the affected commercial flag, then disable the relevant Stripe webhook destination if money movement or duplicate fulfillment is suspected. Preserve ledgers and evidence. Restore saved sandbox secrets only as a coordinated rollback, apply price changes forward, and redeploy the last known-good commit.
