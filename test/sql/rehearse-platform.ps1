# Local-only PostgreSQL smoke checks. Run from the repo root with PostgreSQL on PATH.
# Requires a disposable loopback fixture cluster initialized with -U rehearsal, not Supabase.
# Only extracts the prerequisite tables/routines needed by these two migrations.
$ErrorActionPreference='Stop'
$dir=Get-Item -LiteralPath (Join-Path $env:TEMP 'immagined-rpc-smoke')
if(!(Test-Path (Join-Path $dir.FullName 'PG_VERSION')) -or (Test-Path (Join-Path $dir.FullName 'postmaster.pid'))){throw 'Use a new, stopped smoke cluster only.'}
$port=53998
$start=Start-Process -FilePath (Get-Command postgres.exe).Source -WindowStyle Hidden -ArgumentList "-D `"$($dir.FullName)`" -h 127.0.0.1 -p $port" -RedirectStandardOutput "$($dir.FullName)/smokeout.log" -RedirectStandardError "$($dir.FullName)/smokeerr.log" -PassThru
for($i=0;$i -lt 30;$i++){pg_isready -h 127.0.0.1 -p $port -U rehearsal -d postgres -q;if(!$LASTEXITCODE){break};Start-Sleep -Milliseconds 300}
if($LASTEXITCODE){throw 'isolated startup failed'}
try {
$pidinfo=Get-Content (Join-Path $dir.FullName 'postmaster.pid')
if($pidinfo[1].Replace('/','\') -ne $dir.FullName -or $pidinfo[3] -ne "$port"){throw 'wrong cluster'}
$schema=Get-Content supabase/migrations/20260810000000* -Raw
$pricing=Get-Content supabase/migrations/202612030* -Raw
$script=@'
begin;
create role anon;create role authenticated;create role service_role;
create schema auth; create table auth.users(id uuid primary key,is_anonymous boolean default false);
create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''smoke.actor'',true),'''')::uuid';
create function auth.role() returns text language sql as 'select current_setting(''smoke.role'',true)';
grant usage on schema auth to anon,authenticated,service_role;
create table public.profiles(id uuid primary key references auth.users on delete cascade,role text);
create table public.admin_audit_log(actor_id uuid,action text,details jsonb);
create function public.is_admin() returns boolean language sql stable security definer as 'select exists(select 1 from public.profiles where id=auth.uid() and role in (''owner'',''admin'',''moderator''))';
create table public.billing_runtime_environment(id boolean,stripe_mode text);
insert into public.billing_runtime_environment values(true,'test');
create table public.stripe_customers(user_id uuid,stripe_customer_id text,stripe_mode text);
create table public.purchased_credit_grants(user_id uuid,stripe_mode text,status text,gross_amount_cents int,stripe_checkout_session_id text,stripe_payment_intent_id text,stripe_charge_id text);
create table public.marketplace_purchases(buyer_user_id uuid,status text,gross_amount_cents int,stripe_checkout_session_id text,stripe_payment_intent_id text,stripe_charge_id text);
create table public.stripe_payment_risk_events(stripe_charge_id text,stripe_payment_intent_id text);
'@
$provider=Get-Content supabase/migrations/20260819* -Raw
$script+=$provider.Substring(0,$provider.IndexOf('create or replace function public.admin_get_image_provider_settings'))
$script+="alter table public.image_provider_daily_usage add column unpriced_success_count int default 0;"
$script+=$schema.Substring($schema.IndexOf('create table public.ai_provider_pricing'),$schema.IndexOf(');',$schema.IndexOf('create table public.ai_provider_pricing'))+2-$schema.IndexOf('create table public.ai_provider_pricing'))
$launch=Get-Content supabase/migrations/202608290* -Raw
$script+=$launch.Substring($launch.IndexOf('alter table public.ai_provider_pricing'),$launch.IndexOf(';',$launch.IndexOf('alter table public.ai_provider_pricing'))+1-$launch.IndexOf('alter table public.ai_provider_pricing'))
$script+=$pricing.Substring($pricing.IndexOf('alter table public.ai_provider_pricing'),$pricing.IndexOf('revoke all on function public.estimate_ai_usage_cost_detailed')-$pricing.IndexOf('alter table public.ai_provider_pricing'))

$script+=$provider.Substring($provider.IndexOf('create or replace function public.admin_get_image_provider_settings'),$provider.IndexOf('create or replace function public.admin_update_image_provider_setting')-$provider.IndexOf('create or replace function public.admin_get_image_provider_settings'))
$script+="grant execute on function public.admin_get_image_provider_settings() to authenticated;"
$script+=$provider.Substring($provider.IndexOf('create or replace function public.admin_update_image_provider_setting'),$provider.IndexOf('create or replace function public.record_image_provider_event')-$provider.IndexOf('create or replace function public.admin_update_image_provider_setting'))
$correction=Get-Content supabase/migrations/20261210* -Raw
$script+=$correction.Substring($correction.IndexOf('create or replace function public.record_image_provider_event'),$correction.IndexOf('revoke all on function public.record_image_provider_event')-$correction.IndexOf('create or replace function public.record_image_provider_event'))
$script+=Get-Content supabase/migrations/20261226*sunburst* -Raw
$script+=Get-Content supabase/migrations/20261226*reviews* -Raw
$script+=Get-Content test/sql/platform-reviews.sql -Raw
$script+=Get-Content test/sql/provider-guards.sql -Raw
$script+="rollback;"
$env:PGCLIENTENCODING='UTF8'
$OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$script | psql -X -h 127.0.0.1 -p $port -U rehearsal -d postgres -v ON_ERROR_STOP=1 -q
if($LASTEXITCODE){throw "SQL checks failed: $LASTEXITCODE"}
} finally {pg_ctl stop -D $dir.FullName -m fast -w | Out-Null}
