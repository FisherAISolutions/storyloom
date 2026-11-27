import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const migration = read('supabase/migrations/20260809000000_stripe_billing_entitlements.sql');
const checkout = read('supabase/functions/billing-checkout/index.ts');
const portal = read('supabase/functions/billing-portal/index.ts');
const webhook = read('supabase/functions/stripe-webhook/index.ts');
const shared = read('supabase/functions/_shared/billing.ts');
const edge = read('supabase/functions/story-ai/index.ts');
const starter = read('supabase/migrations/20260813000000_starter_paid_plan.sql');
const launch = read('supabase/migrations/20260825000000_launch_pricing_credit_packs.sql');
const prelaunch = read('supabase/migrations/20260827000000_prelaunch_billing_character_archival.sql');

test('Checkout authenticates and maps plan keys instead of accepting prices', () => {
  assert.ok(checkout.indexOf('await authenticate(request)') < checkout.indexOf("stripe('checkout/sessions'"));
  assert.match(checkout, /typeof body\.plan_key !== 'string'/);
  assert.match(checkout, /Object\.keys\(body\)\.some\(\(key\) => !\['plan_key','request_id'\]\.includes\(key\)\)/);
  assert.match(checkout, /uuidPattern\.test\(body\.request_id\|\|''\)/);
  assert.match(checkout, /claim_subscription_checkout/);
  assert.match(checkout, /integration_identifier:`mystorybook-subscription-/);
  assert.doesNotMatch(checkout, /body\.(price|price_id|stripe_price_id|customer)/);
  assert.match(checkout, /billing_plans/);
  assert.match(prelaunch, /status in\('active','trialing'\).*current_period_end>now\(\)/s);
  assert.match(checkout, /USE_PORTAL/);
});

test('launch catalog replaces the legacy recurring starter with free plus one-time Starter credits', () => {
  assert.match(starter, /plan_key='free'/);
  assert.match(launch, /display_name='MyStorybook AI Free'/);
  assert.match(launch, /story_units_limit=0, image_units_limit=0/);
  assert.match(launch, /'starter','MyStorybook AI Starter','\$2\.99 one time',299,'price_[^']+',1,10,6,false,true/);
  assert.match(starter, /values \('unpaid', 'No active plan', '\$0', 0, null, 0, 0, 6/);
  assert.match(checkout, /\['family','creator'\]\.includes/);
});

test('Family and Creator use finalized server-authoritative launch allowances', () => {
  assert.match(launch, /monthly_price_cents=1299[\s\S]*story_units_limit=10, image_units_limit=100, max_story_pages=24/);
  assert.match(launch, /monthly_price_cents=2499[\s\S]*story_units_limit=25, image_units_limit=250, max_story_pages=30/);
});

test('Portal uses only the authenticated user customer mapping', () => {
  assert.match(portal, /await authenticate\(request\)/);
  assert.match(portal, /\.eq\('user_id', user\.id\)/);
  assert.doesNotMatch(portal, /request\.json|body\.|stripe_customer_id.*body/);
});

test('webhook requires raw-body signature and idempotent event claim', () => {
  assert.match(webhook, /const raw = await request\.text\(\)/);
  assert.match(webhook, /const signature = request\.headers\.get\('Stripe-Signature'\)/);
  assert.match(webhook, /verifyStripeSignature\(raw, signature, secret\)/);
  assert.match(webhook, /STRIPE_CONNECT_WEBHOOK_SECRET/);
  assert.match(webhook, /STRIPE_THIN_WEBHOOK_SECRET/);
  assert.match(shared, /STRIPE_WEBHOOK_SECRET|verifyStripeSignature/);
  assert.match(webhook, /claim_stripe_webhook_event/);
  assert.match(migration, /on conflict\(stripe_event_id\)/);
  assert.match(webhook, /duplicate: true/);
});

test('subscription synchronization covers lifecycle without trusting checkout success', () => {
  for (const event of ['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed']) assert.match(webhook, new RegExp(event.replaceAll('.', '\\.')));
  assert.match(webhook, /Checkout completion is reconciliation only/);
  assert.match(webhook, /status: subscription\.status/);
  assert.match(webhook, /stripe_price_id/);
  assert.match(webhook, /invoice\.payment_failed/);
  assert.match(webhook, /syncFailedInvoice/);
});

test('plan and operation weights are configurable and cost-sensitive', () => {
  assert.match(migration, /when 6 then 1 when 10 then 2 when 15 then 3 when 24 then 4 when 30 then 5/);
  assert.match(migration, /when 3 then 1 when 5 then 1 when 10 then 2/);
  for (const operation of ['generate-character-image','generate-page-image-initial','generate-page-image-repaint','generate-cover']) assert.match(migration, new RegExp(operation));
  assert.match(edge, /existingPage\.data\?\.image_path \? 'generate-page-image-repaint' : 'generate-page-image-initial'/);
});

test('reservation is serialized, finalized on success, and released on failure', () => {
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /v_used \+ v_amount > v_limit/);
  assert.match(migration, /status='consumed'/);
  assert.match(migration, /status='released'/);
  assert.ok(edge.indexOf('assertAiEntitlement') < edge.indexOf('structured(storyPrompt'));
  assert.ok(edge.indexOf('releaseAiEntitlement') < edge.indexOf('safeError(caught)'));
});

test('browser billing service exposes no Stripe authority or secrets', () => {
  const browser = [read('src/services/billing.js'),read('src/pages/Pricing.jsx'),read('src/pages/Billing.jsx')].join('\n');
  assert.doesNotMatch(browser, /STRIPE_SECRET|STRIPE_WEBHOOK|sk_test_|sk_live_|stripe_price_id|stripe_customer_id|stripe_subscription_id/);
  assert.match(browser, /get_billing_summary/);
  assert.match(browser, /billing-checkout/);
  assert.match(browser, /billing-portal/);
});
