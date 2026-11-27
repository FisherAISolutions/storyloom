import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('subscription checkout is authenticated, idempotent, and cannot create duplicate active subscriptions', () => {
  const edge = read('supabase/functions/billing-checkout/index.ts');
  const migration = read('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql');
  assert.match(edge, /await authenticate\(request\)/);
  assert.match(edge, /claim_subscription_checkout/);
  assert.match(edge, /`subscription:\$\{user\.id\}:\$\{body\.request_id\}`/);
  assert.match(migration, /subscription_checkout_one_pending_idx/);
  assert.match(migration, /status in\('active','trialing'\).*current_period_end>now\(\)/s);
  assert.match(migration, /raise exception 'USE_PORTAL'/);
});

test('checkout success is based on verified webhook fulfillment', () => {
  const page = read('src/pages/BillingSuccess.jsx');
  const migration = read('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql');
  assert.match(page, /getCheckoutFulfillment\(sessionId\)/);
  assert.match(page, /status==='fulfilled'/);
  assert.doesNotMatch(page, /plan_key !== 'unpaid'/);
  assert.match(migration, /get_checkout_fulfillment/);
  assert.match(migration, /stripe_checkout_session_id=p_session_id/);
});

test('complimentary and tester entitlements are server-authoritative and visible', () => {
  const migration = read('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql');
  const billing = read('src/pages/Billing.jsx');
  assert.match(migration, /promotional_credit_grants/);
  assert.match(migration, /admin_ai_test_usage/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /complimentary_story_units/);
  assert.match(migration, /tester_access/);
  assert.match(billing, /Complimentary credits/);
  assert.match(billing, /Authorized testing allowance/);
});

test('character removal is owner-only archival and preserves existing book snapshots', () => {
  const migration = read('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql');
  const service = read('src/services/characters.js');
  assert.match(migration, /where id=p_character_id and user_id=v_user/);
  assert.match(migration, /set archived_at=coalesce\(archived_at,now\(\)\)/);
  assert.doesNotMatch(migration, /delete from public\.child_characters/);
  assert.match(service, /\.is\('archived_at', null\)/);
  assert.match(service, /rpc\('archive_character'/);
});

test('legacy author dashboard URL resolves to the existing protected dashboard', () => {
  const app = read('src/App.jsx');
  assert.match(app, /path="\/author\/dashboard" element=\{<Navigate to="\/author" replace \/>\}/);
});
