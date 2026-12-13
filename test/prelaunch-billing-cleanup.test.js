import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration=fs.readFileSync('supabase/migrations/20261212000000_prelaunch_test_billing_cleanup.sql','utf8');
const billing=fs.readFileSync('supabase/functions/_shared/billing.ts','utf8');
const portal=fs.readFileSync('supabase/functions/billing-portal/index.ts','utf8');
const webhook=fs.readFileSync('supabase/functions/stripe-webhook/index.ts','utf8');
const rollback=fs.readFileSync('docs/billing/PRELAUNCH_TEST_BILLING_CLEANUP.md','utf8');
const rollbackSql=fs.readFileSync('scripts/billing/rollback-prelaunch-test-billing-cleanup.sql','utf8');

test('cleanup archives only approved test billing associations',()=>{
  for(const table of ['stripe_customers','subscriptions','subscription_checkout_requests','credit_checkout_requests','purchased_credit_grants','stripe_webhook_events']){
    assert.match(migration,new RegExp(`'${table}'`));
    assert.match(migration,new RegExp(`delete from public\\.${table}`));
  }
  for(const preserved of ['profiles','stories','story_pages','child_characters','promotional_credit_grants','admin_ai_test_limits','ai_usage']){
    assert.doesNotMatch(migration,new RegExp(`delete from public\\.${preserved}`));
  }
  assert.doesNotMatch(migration,/update public\.(billing_plans|credit_products)/);
  assert.doesNotMatch(migration,/update public\.(marketplace_settings|growth_program_settings|premium_media_settings)/);
});

test('cleanup fails closed around reservations and non-test records',()=>{
  assert.match(migration,/PURCHASED_CREDIT_RESERVATIONS_PRESENT/);
  assert.match(migration,/AI_RESERVATIONS_PRESENT/);
  assert.match(migration,/NON_TEST_BILLING_RECORDS_PRESENT/);
  assert.match(migration,/ARCHIVE_COUNT_MISMATCH/);
  assert.match(migration,/enable row level security/);
  assert.match(migration,/revoke all on public\.billing_test_cleanup_runs,public\.billing_test_archive_records from public,anon,authenticated/);
  assert.match(migration,/BILLING_ARCHIVE_IMMUTABLE/);
});

test('customer mappings are isolated by Stripe mode',()=>{
  assert.match(migration,/primary key \(user_id,stripe_mode\)/);
  assert.match(migration,/billing_runtime_environment/);
  assert.match(migration,/BILLING_MODE_CLEANUP_REQUIRED/);
  assert.match(migration,/if tg_op='INSERT' then\s+new\.stripe_mode:=v_mode/);
  assert.match(billing,/export function stripeMode\(\)/);
  assert.match(billing,/eq\('stripe_mode', mode\)/);
  assert.match(billing,/stripe_mode: mode/);
  assert.match(portal,/eq\('stripe_mode',stripeMode\(\)\)/);
  assert.match(webhook,/onConflict: 'user_id,stripe_mode'/);
  assert.match(webhook,/stripe_mode:stripeMode\(\)/);
});

test('old or wrong-environment billing webhooks are ignored before claiming',()=>{
  const guard=webhook.indexOf("service.rpc('stripe_event_environment_allowed'");
  const claim=webhook.indexOf("service.rpc('claim_stripe_webhook_event'");
  assert.ok(guard>0&&claim>guard);
  assert.match(webhook,/billingStateEvents\.has\(event\.type\)/);
  assert.match(webhook,/reason:'environment_mismatch'/);
  assert.match(migration,/p_created_at>=v_environment\.accept_events_created_at_or_after/);
  assert.match(migration,/auth\.role\(\)<>'service_role'/);
});

test('rollback is guarded and restores archived rows transactionally',()=>{
  assert.match(rollback,/begin;/);
  assert.match(rollback,/RESTORE_TARGET_NOT_EMPTY/);
  assert.match(rollback,/jsonb_populate_record/);
  assert.match(rollback,/archived_counts/);
  assert.match(rollback,/commit;/);
  assert.match(rollbackSql,/\\set ON_ERROR_STOP on/);
  assert.match(rollbackSql,/RESTORE_TARGET_NOT_EMPTY/);
  assert.match(rollbackSql,/jsonb_populate_record/);
});

test('staff and complimentary paths remain independent of subscriptions',()=>{
  const entitlement=fs.readFileSync('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql','utf8');
  assert.match(entitlement,/v_role in\('owner','admin','tester'\)/);
  assert.match(entitlement,/admin_ai_test_limits/);
  assert.match(entitlement,/promotional_credit_grants/);
  assert.doesNotMatch(migration,/delete from public\.(admin_ai_test_limits|admin_ai_test_usage|promotional_credit_grants|promotional_credit_reservations|entitlement_usage)/);
});
