\set ON_ERROR_STOP on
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

  if not found or v_run.stripe_mode not in ('test','mixed') then raise exception 'RESTORE_ARCHIVE_NOT_FOUND';end if;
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
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='stripe_customers' and stripe_mode='test';
  insert into public.subscriptions
    select (jsonb_populate_record(null::public.subscriptions,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='subscriptions' and stripe_mode='test';
  insert into public.subscription_checkout_requests
    select (jsonb_populate_record(null::public.subscription_checkout_requests,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='subscription_checkout_requests';
  insert into public.credit_checkout_requests
    select (jsonb_populate_record(null::public.credit_checkout_requests,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='credit_checkout_requests';
  insert into public.purchased_credit_grants
    select (jsonb_populate_record(null::public.purchased_credit_grants,record_data)).*
    from public.billing_test_archive_records where cleanup_run_id=v_run.id and source_table='purchased_credit_grants' and stripe_mode='test';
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
