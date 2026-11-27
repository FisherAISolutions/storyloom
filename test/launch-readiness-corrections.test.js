import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(path, 'utf8');

test('commercial activation exposes prerequisite failures and success feedback', () => {
  const service = read('src/services/admin.js');
  const page = read('src/pages/AdminControlCenter.jsx');
  assert.match(service, /SELLER_POLICY_NOT_ACTIVE/);
  assert.match(service, /AFFILIATE_POLICY_NOT_ACTIVE/);
  assert.match(service, /REFERRAL_POLICY_NOT_ACTIVE/);
  assert.match(page, /Commercial settings saved/);
});

test('referral scheduler is secret-authenticated and service-role only', () => {
  const runner = read('supabase/functions/referral-rewards-runner/index.ts');
  const migration = read('supabase/migrations/20260826000000_marketplace_affiliate_payout_completion.sql');
  assert.match(runner, /REFERRAL_REWARDS_CRON_SECRET/);
  assert.match(runner, /AUTH_REQUIRED/);
  assert.match(runner, /grant_due_customer_referral_rewards/);
  assert.match(migration, /auth\.role\(\)<>'service_role'/);
  assert.match(migration, /on conflict\(request_id\)/);
  assert.match(migration, /for update skip locked/);
});

test('AI usage records provider-reported modalities without fabricating values', () => {
  const storyAi = read('supabase/functions/story-ai/index.ts');
  const migration = read('supabase/migrations/20260829000000_launch_readiness_corrections.sql');
  for (const field of ['input_text_tokens','input_image_tokens','cached_input_tokens','image_output_tokens']) {
    assert.match(storyAi, new RegExp(`${field}:`));
    assert.match(migration, new RegExp(`add column ${field}`));
  }
  assert.match(storyAi, /\?\? null/);
  assert.match(migration, /effective_to/);
});

test('reader uses a curved physical sheet animation in both directions', () => {
  const css = read('src/index.css');
  assert.match(css, /reader-sheet-next-out/);
  assert.match(css, /reader-sheet-previous-out/);
  assert.match(css, /perspective\(1500px\)/);
  assert.match(css, /border-radius: 18% 45%/);
  assert.match(css, /box-shadow: -22px/);
});
