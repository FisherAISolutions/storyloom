# Prelaunch test billing cleanup

Status: prepared and locally validated; not applied to production.

Migration `20261212000000_prelaunch_test_billing_cleanup.sql` archives the six approved test-billing tables as JSONB, removes their active associations, and advances a server-only webhook cutoff. It does not modify Auth users, profiles, stories, characters, media, AI usage, complimentary grants, staff limits, catalog prices, plan allowances, commercial settings, or AI models.

## Required preflight

1. Confirm the linked Supabase project is `lhpegfrbevtoppdlgrfa`.
2. Authenticate Stripe CLI to the Stripe account referenced by the deployed `STRIPE_SECRET_KEY`. Retrieve every database Customer, Subscription, Checkout Session, PaymentIntent, and Charge ID read-only and confirm `livemode=false` and account ownership.
3. Confirm the database counts still match the approved counts and that `purchased_credit_reservations`, reserved customer entitlements, and reserved staff usage are zero.
4. Confirm all six configured Price IDs are unchanged.
5. Confirm paid selling, commissions, referrals, transfers, payouts, and premium programs remain disabled.
6. Dry-run the migration and stop if any other migration is pending.

The migration fails transactionally if any purchased-credit reservation, AI reservation, or non-test billing row exists.

## Rollback procedure

Rollback restores only the most recent cleanup archive. Run it only while Stripe remains in test mode, commercial programs remain disabled, and no new billing rows have been created after cleanup.

Use `scripts/billing/rollback-prelaunch-test-billing-cleanup.sql`. Its complete reviewed contents are reproduced below for operator visibility.

```sql
begin;

do $$
declare v_run public.billing_test_cleanup_runs;
begin
  select * into v_run
  from public.billing_test_cleanup_runs
  where restored_at is null
  order by created_at desc
  limit 1
  for update;

  if not found or v_run.stripe_mode <> 'test' then raise exception 'RESTORE_ARCHIVE_NOT_FOUND';end if;
  if exists(select 1 from public.stripe_customers)
    or exists(select 1 from public.subscriptions)
    or exists(select 1 from public.subscription_checkout_requests)
    or exists(select 1 from public.credit_checkout_requests)
    or exists(select 1 from public.purchased_credit_grants)
    or exists(select 1 from public.stripe_webhook_events) then
    raise exception 'RESTORE_TARGET_NOT_EMPTY';
  end if;

  insert into public.stripe_customers
    select (jsonb_populate_record(null::public.stripe_customers,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='stripe_customers';
  insert into public.subscriptions
    select (jsonb_populate_record(null::public.subscriptions,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='subscriptions';
  insert into public.subscription_checkout_requests
    select (jsonb_populate_record(null::public.subscription_checkout_requests,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='subscription_checkout_requests';
  insert into public.credit_checkout_requests
    select (jsonb_populate_record(null::public.credit_checkout_requests,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='credit_checkout_requests';
  insert into public.purchased_credit_grants
    select (jsonb_populate_record(null::public.purchased_credit_grants,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='purchased_credit_grants';
  insert into public.stripe_webhook_events
    select (jsonb_populate_record(null::public.stripe_webhook_events,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='stripe_webhook_events';

  update public.billing_runtime_environment
  set accept_events_created_at_or_after=coalesce(v_run.previous_accept_events_after,v_run.created_at),
      cleanup_run_id=null,updated_at=now()
  where id=true and stripe_mode='test';

  update public.billing_test_cleanup_runs
  set restored_at=now(),restore_reason='Owner-approved rollback'
  where id=v_run.id;
end;$$;

commit;
```

After rollback, compare restored counts with `billing_test_cleanup_runs.archived_counts`, verify staff/complimentary eligibility, and keep old Stripe webhook destinations disabled until the event cutoff is reviewed.

## Future live cutover

Do not change `billing_runtime_environment.stripe_mode` directly until the live Stripe account, restricted key, three live webhook secrets, and six live Prices are verified. The mode-switch trigger rejects a switch while active test subscriptions or purchased credits remain. `STRIPE_LIVE_MODE` stays disabled for this cleanup.
