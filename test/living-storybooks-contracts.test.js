import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=(path)=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const migration=read('supabase/migrations/20260828000000_living_storybooks_foundation.sql');
const providers=read('supabase/functions/_shared/premium-media.ts');

test('premium programs and providers are disabled by default',()=>{
  assert.match(migration,/narration_enabled boolean not null default false/);
  assert.match(migration,/living_storybooks_enabled boolean not null default false/);
  assert.match(migration,/paid_video_generation_enabled boolean not null default false/);
  assert.match(migration,/public_demo_enabled boolean not null default false/);
  assert.match(migration,/enabled boolean not null default false/);
});

test('premium records are private, owner scoped, and service-written',()=>{
  assert.match(migration,/alter table public\.premium_purchases enable row level security/);
  assert.match(migration,/premium_purchase_story_owner_fk/);
  assert.match(migration,/Owners read premium purchases/);
  assert.match(migration,/revoke all on public\.premium_generation_jobs from public,anon,authenticated/);
  assert.match(migration,/grant all on public\.premium_media_settings[\s\S]*to service_role/);
  assert.doesNotMatch(migration,/grant insert|grant update|grant delete/i);
});

test('generation jobs prevent duplicate page work and callbacks',()=>{
  assert.match(migration,/idempotency_key uuid not null unique/);
  assert.match(migration,/provider_job_id text unique/);
  assert.match(migration,/callback_event_id text unique/);
  assert.match(migration,/unique\(premium_book_id,story_page_id,media_kind\)/);
  assert.match(migration,/lease_expires_at/);
});

test('premium media stores private paths and retains static fallback',()=>{
  assert.match(migration,/storage_path is null or storage_path !~ '\^\(https\?:\|data:\)'/);
  assert.match(migration,/poster_path text/);
  assert.match(migration,/timing_metadata jsonb/);
  assert.match(migration,/status in \('pending','generating','ready','failed','canceled'\)/);
});

test('mock provider and selection contract cannot silently choose an unapproved provider',()=>{
  assert.match(providers,/class MockPremiumMediaProvider/);
  assert.match(providers,/approvedKeys\.includes\(candidate\.key\)/);
  assert.match(providers,/PREMIUM_PROVIDER_UNAVAILABLE/);
  assert.match(providers,/boundedClipDuration/);
  assert.doesNotMatch(providers,/fetch\(|api[_-]?key|authorization/i);
});

test('premium settings are owner controlled and audited',()=>{
  assert.match(migration,/p\.id=v_actor and p\.role='owner'/);
  assert.match(migration,/premium_media_settings_updated/);
  assert.match(migration,/admin_audit_log/);
});
