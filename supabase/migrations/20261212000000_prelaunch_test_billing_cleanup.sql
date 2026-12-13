-- Reversible prelaunch cleanup of owner-only Stripe test history.
-- This migration intentionally preserves users, content, AI usage, staff access,
-- complimentary grants, catalog prices, and all commercial feature settings.

begin;

create table public.billing_test_cleanup_runs (
  id uuid primary key default gen_random_uuid(),
  stripe_mode text not null check (stripe_mode in ('test','live','mixed')),
  reason text not null,
  archived_counts jsonb not null,
  previous_accept_events_after timestamptz,
  created_at timestamptz not null default now(),
  restored_at timestamptz,
  restore_reason text
);

create table public.billing_test_archive_records (
  cleanup_run_id uuid not null references public.billing_test_cleanup_runs(id) on delete restrict,
  source_table text not null check (source_table in (
    'stripe_customers','subscriptions','subscription_checkout_requests',
    'credit_checkout_requests','purchased_credit_grants','stripe_webhook_events'
  )),
  source_pk text not null,
  user_id uuid,
  stripe_mode text not null check (stripe_mode in ('test','live','legacy_unverified','not_applicable')),
  record_data jsonb not null,
  archived_at timestamptz not null default now(),
  primary key (cleanup_run_id, source_table, source_pk)
);

alter table public.billing_test_cleanup_runs enable row level security;
alter table public.billing_test_archive_records enable row level security;
revoke all on public.billing_test_cleanup_runs,public.billing_test_archive_records from public,anon,authenticated;

create or replace function public.prevent_billing_archive_mutation()
returns trigger language plpgsql security definer set search_path='' as $$
begin raise exception 'BILLING_ARCHIVE_IMMUTABLE';end;$$;
revoke all on function public.prevent_billing_archive_mutation() from public,anon,authenticated;
create trigger billing_test_archive_immutable before update or delete on public.billing_test_archive_records
for each row execute function public.prevent_billing_archive_mutation();

alter table public.stripe_customers
  add column stripe_mode text constraint stripe_customers_stripe_mode_check
    check (stripe_mode in ('test','live','legacy_unverified'));

alter table public.subscriptions
  add column stripe_mode text constraint subscriptions_stripe_mode_check
    check (stripe_mode in ('test','live','legacy_unverified'));
alter table public.purchased_credit_grants
  add column stripe_mode text check (stripe_mode in ('test','live'));

-- Environment classification is explicit and fail-closed. Never default legacy
-- rows to test before their originating Stripe environment is established.
update public.subscriptions
set stripe_mode=case stripe_subscription_id
  when 'sub_1U2M77HEiMUagmivB6G40OLK' then 'legacy_unverified'
  when 'sub_1UgKxiH8FszCF9JPfsI1nOlz' then 'test'
  when 'sub_1UgOFAH8FszCF9JPbbE0nnu8' then 'test'
end;

do $$
begin
  if exists(select 1 from public.subscriptions where stripe_mode is null) then
    raise exception 'UNKNOWN_SUBSCRIPTION_ENVIRONMENT';
  end if;
  if exists(
    select stripe_customer_id from public.subscriptions
    group by stripe_customer_id having count(distinct stripe_mode)>1
  ) then raise exception 'AMBIGUOUS_CUSTOMER_ENVIRONMENT';end if;
end;$$;

update public.stripe_customers sc set stripe_mode=x.stripe_mode
from (
  select stripe_customer_id,min(stripe_mode) stripe_mode
  from public.subscriptions group by stripe_customer_id
) x where x.stripe_customer_id=sc.stripe_customer_id;

-- The owner verified that all permanent-credit purchases are sandbox test
-- purchases and that no real customer payment has occurred. This association
-- classifies only customers tied to those preserved grant records; any other
-- unclassified customer aborts the migration.
update public.stripe_customers sc set stripe_mode='test'
where stripe_mode is null
  and exists(select 1 from public.purchased_credit_grants g where g.user_id=sc.user_id);
update public.purchased_credit_grants set stripe_mode='test';
-- Independently verified sandbox customer.
-- Stripe account: acct_1S5NiGH8FszCF9JP
-- Customer livemode=false and Supabase metadata verified.
update public.stripe_customers
set stripe_mode='test'
where stripe_mode is null
  and stripe_customer_id='cus_VkRsarfydkMCoI'
  and user_id='5f7a88a4-1fe2-4ceb-a709-14316ad29799';

do $$
begin
  if exists(select 1 from public.stripe_customers where stripe_mode is null)
    or exists(select 1 from public.purchased_credit_grants where stripe_mode is null) then
    raise exception 'UNKNOWN_BILLING_OBJECT_ENVIRONMENT';
  end if;
  if exists(
    select 1 from public.subscriptions
    where stripe_mode='legacy_unverified'
      and (stripe_subscription_id<>'sub_1U2M77HEiMUagmivB6G40OLK' or status<>'canceled')
  ) then raise exception 'UNAPPROVED_LEGACY_BILLING_RECORD';end if;
  if exists(select 1 from public.subscriptions where stripe_mode='live')
    or exists(select 1 from public.stripe_customers where stripe_mode='live')
    or exists(select 1 from public.purchased_credit_grants where stripe_mode='live') then
    raise exception 'UNAPPROVED_LIVE_BILLING_RECORD';
  end if;
end;$$;

alter table public.stripe_customers drop constraint stripe_customers_pkey;
alter table public.stripe_customers add primary key (user_id,stripe_mode);

create table public.billing_runtime_environment (
  id boolean primary key default true check (id),
  stripe_mode text not null check (stripe_mode in ('test','live')),
  accept_events_created_at_or_after timestamptz not null,
  cleanup_run_id uuid references public.billing_test_cleanup_runs(id) on delete restrict,
  updated_at timestamptz not null default now()
);
alter table public.billing_runtime_environment enable row level security;
revoke all on public.billing_runtime_environment from public,anon,authenticated;

insert into public.billing_runtime_environment(id,stripe_mode,accept_events_created_at_or_after)
values(true,'test',now());

create or replace function public.enforce_current_stripe_mode()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_mode text;
begin
  select stripe_mode into v_mode from public.billing_runtime_environment where id=true;
  if tg_op='INSERT' then
    new.stripe_mode:=v_mode;
  elsif new.stripe_mode is distinct from v_mode then
    raise exception 'STRIPE_MODE_MISMATCH';
  end if;
  return new;
end;$$;
revoke all on function public.enforce_current_stripe_mode() from public,anon,authenticated;

create trigger stripe_customers_current_mode before insert or update of stripe_mode on public.stripe_customers
for each row execute function public.enforce_current_stripe_mode();
create trigger subscriptions_current_mode before insert or update of stripe_mode on public.subscriptions
for each row execute function public.enforce_current_stripe_mode();
create trigger purchased_credit_grants_current_mode before insert or update of stripe_mode on public.purchased_credit_grants
for each row execute function public.enforce_current_stripe_mode();

create or replace function public.prevent_unsafe_stripe_mode_switch()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.stripe_mode is distinct from old.stripe_mode and (
    exists(select 1 from public.subscriptions where stripe_mode=old.stripe_mode and status in ('active','trialing','past_due','unpaid','incomplete','paused'))
    or exists(select 1 from public.purchased_credit_grants where stripe_mode=old.stripe_mode and status='active')
  ) then raise exception 'BILLING_MODE_CLEANUP_REQUIRED';end if;
  new.updated_at:=now();
  return new;
end;$$;
revoke all on function public.prevent_unsafe_stripe_mode_switch() from public,anon,authenticated;
create trigger billing_runtime_safe_mode_switch before update on public.billing_runtime_environment
for each row execute function public.prevent_unsafe_stripe_mode_switch();

create or replace function public.stripe_event_environment_allowed(p_livemode boolean,p_created_at timestamptz)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare v_environment public.billing_runtime_environment;
begin
  if auth.role()<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED';end if;
  select * into v_environment from public.billing_runtime_environment where id=true;
  return found
    and p_livemode=(v_environment.stripe_mode='live')
    and p_created_at is not null
    and p_created_at>=v_environment.accept_events_created_at_or_after;
end;$$;
revoke all on function public.stripe_event_environment_allowed(boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.stripe_event_environment_allowed(boolean,timestamptz) to service_role;

do $$
declare
  v_run_id uuid:=gen_random_uuid();
  v_cutoff timestamptz:=clock_timestamp();
  v_previous_cutoff timestamptz;
  v_counts jsonb;
begin
  if exists(select 1 from public.purchased_credit_reservations) then
    raise exception 'PURCHASED_CREDIT_RESERVATIONS_PRESENT';
  end if;
  if exists(select 1 from public.entitlement_usage where status='reserved')
    or exists(select 1 from public.admin_ai_test_usage where status='reserved') then
    raise exception 'AI_RESERVATIONS_PRESENT';
  end if;
  select accept_events_created_at_or_after into v_previous_cutoff
  from public.billing_runtime_environment where id=true for update;

  select jsonb_build_object(
    'stripe_customers',(select count(*) from public.stripe_customers),
    'subscriptions',(select count(*) from public.subscriptions),
    'subscription_checkout_requests',(select count(*) from public.subscription_checkout_requests),
    'credit_checkout_requests',(select count(*) from public.credit_checkout_requests),
    'purchased_credit_grants',(select count(*) from public.purchased_credit_grants),
    'stripe_webhook_events',(select count(*) from public.stripe_webhook_events)
  ) into v_counts;

  insert into public.billing_test_cleanup_runs(id,stripe_mode,reason,archived_counts,previous_accept_events_after)
  values(v_run_id,'mixed','Owner-approved prelaunch cleanup of test billing associations with separately preserved stale legacy subscription',v_counts,v_previous_cutoff);

  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'stripe_customers',user_id::text,user_id,stripe_mode,to_jsonb(t) from public.stripe_customers t;
  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'subscriptions',id::text,user_id,stripe_mode,to_jsonb(t) from public.subscriptions t;
  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'subscription_checkout_requests',id::text,user_id,'not_applicable',to_jsonb(t) from public.subscription_checkout_requests t;
  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'credit_checkout_requests',id::text,user_id,'not_applicable',to_jsonb(t) from public.credit_checkout_requests t;
  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'purchased_credit_grants',id::text,user_id,stripe_mode,to_jsonb(t) from public.purchased_credit_grants t;
  insert into public.billing_test_archive_records(cleanup_run_id,source_table,source_pk,user_id,stripe_mode,record_data)
    select v_run_id,'stripe_webhook_events',stripe_event_id,null,'not_applicable',to_jsonb(t) from public.stripe_webhook_events t;

  delete from public.credit_checkout_requests;
  delete from public.subscription_checkout_requests;
  delete from public.purchased_credit_grants;
  delete from public.subscriptions;
  delete from public.stripe_customers;
  delete from public.stripe_webhook_events;

  alter table public.stripe_customers drop constraint stripe_customers_stripe_mode_check;
  alter table public.stripe_customers add constraint stripe_customers_stripe_mode_check check (stripe_mode in ('test','live'));
  alter table public.subscriptions drop constraint subscriptions_stripe_mode_check;
  alter table public.subscriptions add constraint subscriptions_stripe_mode_check check (stripe_mode in ('test','live'));
  alter table public.stripe_customers alter column stripe_mode set default 'test',alter column stripe_mode set not null;
  alter table public.subscriptions alter column stripe_mode set default 'test',alter column stripe_mode set not null;
  alter table public.purchased_credit_grants alter column stripe_mode set default 'test',alter column stripe_mode set not null;

  update public.billing_runtime_environment
  set accept_events_created_at_or_after=v_cutoff,cleanup_run_id=v_run_id,updated_at=v_cutoff
  where id=true;

  if (select count(*) from public.billing_test_archive_records where cleanup_run_id=v_run_id)
    <> coalesce((v_counts->>'stripe_customers')::integer,0)
      +coalesce((v_counts->>'subscriptions')::integer,0)
      +coalesce((v_counts->>'subscription_checkout_requests')::integer,0)
      +coalesce((v_counts->>'credit_checkout_requests')::integer,0)
      +coalesce((v_counts->>'purchased_credit_grants')::integer,0)
      +coalesce((v_counts->>'stripe_webhook_events')::integer,0) then
    raise exception 'ARCHIVE_COUNT_MISMATCH';
  end if;
end;$$;

comment on table public.billing_test_archive_records is
  'Owner-approved immutable archive of removed prelaunch test billing associations. No browser grants or RLS policies.';
comment on table public.billing_runtime_environment is
  'Server-only Stripe mode and webhook replay boundary. Live mode requires a separately approved cutover.';

commit;
