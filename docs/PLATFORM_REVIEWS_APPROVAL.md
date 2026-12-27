# Proposed disclosures — owner approval required

Not published, not legal advice, and not attorney-reviewed. If approved, insert these sections before “Changes and contact” in the corresponding policy pages and update the effective dates. Confirm the moderation contact, actual retention requirements and account removal process before launch.

## Terms of Service — Public platform reviews

**Who may post.** If you are at least 18 and have used Immagined, you can leave one voluntary review per account, even if you have never paid. Tell us about your own experience. We welcome criticism as well as praise. There is no reward for leaving a review. Do not impersonate someone, submit invented experiences or use extra accounts to influence the rating.

**What you agree to share.** You keep your rights in what you write. When you submit a review, you confirm that you are an adult, the review is genuine and you agree to let Immagined display it publicly under your chosen pen name if approved. Do not include children's names, ages, schools, photos, locations or other identifying details. Keep out personal information, contact details, links and images.

**How moderation works.** A person checks submissions and edits before publication. We apply the same rules to every rating. We show the most recently published reviews first and calculate the average from all currently published ratings. We may reject or hide spam, harassment, fraud, impersonation, inappropriate content or private information, not a low rating or criticism. Moderators cannot rewrite your text or change your stars. Signed-in adults can report a published review. To appeal a moderation decision, email support@immagined.com.

**Your choices.** In Billing, you may edit or delete your review. An edit takes it off public display until approved again. Deleting your review removes it from the public list and rating calculation. We cannot erase copies others have saved or guarantee when search engines and third parties will remove their copies. A Verified Customer badge indicates an eligible live purchase, not a recommendation by Immagined. A missing badge does not mean the review is dishonest.

## Privacy Policy — Public platform reviews

**What others see.** An approved review is public and may be indexed by search engines. Anyone may see your chosen pen name, rating, title, review text, publication date, review ID, revision number and, where eligible, a Verified Customer badge. We do not add your login email, account name, private book files, uploaded photos or payment identifiers to your public review. Do not put personal details in the text, especially anything identifying a child.

**What we use privately.** We link your review to your account so you can manage it and we can prevent duplicates. We record when you submitted your review and agreed to public display, its revision number, and moderation decisions and reasons. We do not keep a separate copy of each earlier draft in the moderation history. We also record reports, including the reporting account and selected reason, and limit repeated submissions to reduce spam. These records are not part of the public review. The designated Owner moderator can read submissions before publication, see reports and moderation history, and check them for privacy and safety.

**Purchase verification.** We check eligible successful live payments and related refund or dispute information. We may keep a private link between your account and payment references, such as invoice, customer and charge IDs, for that purpose, even if you have not written a review. Test payments, staff allowances and free credits do not qualify. The badge may change if a payment is reversed or we can no longer verify it. We do not display the product, amount paid or payment identifiers with the badge.

**Editing and deletion.** In Billing, choose Leave a Review / Manage. Editing replaces the text and takes the review out of public view and the average until we approve it again. Deleting your review removes its text, title, pen name, rating, consent record, linked reports and moderation history from our active review system. You can request privacy assistance, correction or removal at support@immagined.com.

**What may remain.** Deleting a review does not delete your account, books, credits or payment history. While your account exists, we may retain a submission counter and the start of its one-hour counting window to limit spam, along with payment references used for verification. The counter contains no review text. The one-hour window is not a deletion deadline. Reports you made about other reviews may remain until resolved, the review is edited or removed, or your account is deleted.

**Account deletion.** Once your account is deleted, the active review system removes your review, your reports, your submission counter and your review-specific payment references. If you moderated another person’s review, the decision and reason may remain with that review without your account ID. Separate records needed for billing, security or legal obligations remain subject to our existing retention rules.

**Backups and other copies.** Deletion from our active system does not erase earlier backups immediately. A deleted review may remain in a recovery backup until that backup expires under its retention schedule or is securely removed. Separately saved backups may have different schedules. Removing a review from Immagined cannot guarantee immediate removal from search results, cached pages, screenshots or other third-party copies. People and services outside our control may keep copies indefinitely.


## Why these additions

- The sharing rules currently describe books, not separate platform feedback. The new terms explain public permission, voluntary participation, equal treatment of ratings, reporting and withdrawal.
- The current privacy text does not explain pen names, moderation records, consent, anti-spam counters or the limited use of payment evidence. These additions distinguish public fields from private data and explain deletion limits.
- The privacy and appeals contact is support@immagined.com. No other policy changes are proposed. Keep current terms on billing, rights in stories, disputes and refunds. These paragraphs are proposals for approval, not legal certification.

## Moderation checklist

Review pending submissions oldest first, regardless of stars. Read the title and body for names, schools, locations, contact details, sensitive details and abuse. Never publish if identifying information may be present. Reject or hide only for a listed violation. Never rewrite feedback. Check reports promptly and record a reason for every action. Restore legitimate feedback. Only the existing Owner role can moderate. An Owner cannot act on their own submission. With one Owner, keep their submission private. Billing → Leave a Review / Manage lets the author edit or delete. Deletion removes associated moderation history; account deletion also removes badge evidence and throttling. Payment history stays under existing billing rules. The badge is not an endorsement. To handle a personal-information report urgently, filter Reported, select Privacy and hide it. Reject or hide only for cause, never for a low score.

## Release gate and operations — internal, not policy language

Local preparation only. No authorization to publish or deploy. The final draft is prepared in the local Terms and Privacy pages only. Confirm the revision date before publication. The two disclosure sections above are the entire proposed policy addition. Confirm support@immagined.com receives mail and is monitored and approve both before publication. Use the actual publication date; do not predate consent. The existing Owner is the initial reviewer. No account promotion or email-based role assignment. If there is more than one Owner, stop before rollout and confirm the intended moderator. Age is self-attested. No automated tool recognizes every name.

### Required before approval

Verify support@immagined.com receives an external message and can reply. Confirm VITE_SUPPORT_EMAIL=support@immagined.com and VITE_SUPPORT_EMAIL_VERIFIED=true for Pages without disclosing unrelated variables. Confirm the actual backup schedule and who removes retained manual exports. Reapply privacy removals before bringing a restored snapshot online.

### Release only after separate authorization

1. In the existing production Supabase project, independently match the project name and reference to the deployed site and the approved release target. Verify migration history, a current recoverable backup, both deployed function versions, existing Pages build, exactly one expected Owner and the OpenAI row set to gpt-image-2. Stop on drift. Do not print secrets or customer IDs. Compare pre/post counts of accounts, stories, characters, credits and existing grants, plus model, limits and fallback flags. For the known Starter, privately compare the existing grant and remaining units, event completion and unique checkout key without replaying any event.
2. Review only the local release commit against the latest main. Verify both prior affiliate branch tips are ancestors and the required billing checks passed. Keep .temp, local fixtures, credentials, build output and screenshots out of the release. Prepare the current Vite dist artifact before changing the database. Do not point a preview at production or allow an early automatic Pages release.
3. Pause new image generation and drain outstanding requests. Leave checkout and the existing signed webhook running. Verify the migration preview contains only these pending migrations in order:
   - 20261226000000_openai_image_sunburst.sql — provider selection, model pricing and reservations. No UPDATE of saved OpenAI model. Historical pricing and usage remain intact.
   - 20261226010000_platform_reviews.sql — private review tables and restricted RPCs. No customer backfill, account changes or update to any purchase, credit, subscription or billing setting.
4. Apply only those approved migrations, then check history, RPC permissions, no unapproved public data and Owner-only guards. Deploy story-ai in place with existing in-function authentication. Check the saved GPT Image 2 without generating images. Keep staff-only Cloudflare priority and existing caps. Never automatically change the model on failure.
5. Deploy stripe-webhook in place with the same URL, existing signature checks and environment boundary. No event list, API key, product, price, credit or Stripe setting changes. The optional receipt task only runs for eligible live paid subscription invoices after the existing billing work succeeds. It cannot grant credits. A missing charge or interrupted task means no new invoice-based badge; no backfill or event replay. Starter badges use existing grant evidence. Check the function logs for receipt availability errors. An earlier API version or invoice shape may not provide a charge ID.
6. After verifying billing and permission checks, publish the approved UI and effective-dated policy pages together via the existing Cloudflare Pages pipeline. Confirm signed-out visibility, customer denials, empty queue, Owner dashboard settings after refresh and Billing access. Confirm the existing grant and usage totals are unchanged. Do not use actual charges or paid generations for smoke tests. Resume generation only after the matching adapter and settings are confirmed.

### Rollback

Pause generation. Revert the affected Pages release without showing old sample endorsements (use a maintenance view if needed). If privacy is at risk, immediately restrict the public review RPC and submissions. Restore the previous signed webhook in place if necessary; never delete it, replay successful payments or regrant credits. If restoring the previous generation adapter, first verify the model and pricing it can handle and drain concurrent jobs. Keep new pricing, review history, customer data and migration records; apply a reviewed forward correction instead of dropping tables. Do not publish an old privacy notice while continuing undisclosed review processing.

### Verification scope

Offline synthetic signed webhook requests, simulated service responses, a loopback PostgreSQL fixture and network-blocked Chromium. No real customer, Stripe API, Stripe dashboard, provider calls or remote schema checks. Scripts: test/review-webhook-isolation.test.js; test/sql/rehearse-platform.ps1 (disposable local fixture only); scripts/check-platform-reviews.cjs (external Playwright after Vite build). This is not a live Stripe certification.
