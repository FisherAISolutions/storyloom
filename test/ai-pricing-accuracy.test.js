import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const sql=readFileSync('supabase/migrations/20261203000000_ai_usage_pricing_accuracy.sql','utf8');
const correction=readFileSync('supabase/migrations/20261210000000_ai_cost_reliability.sql','utf8');

test('current text pricing separates cached input and is effective-dated',()=>{
  assert.match(sql,/gpt-5\.6-sol',5,0\.5,30/);
  assert.match(sql,/2026-12-01T00:00:00Z/);
  assert.match(sql,/greatest\(coalesce\(p_input_tokens,0\)-coalesce\(p_cached_input_tokens,0\),0\)/);
  assert.match(sql,/p\.cached_input_usd_per_million/);
});

test('image pricing uses provider-reported text, image input, and image output tokens',()=>{
  assert.match(sql,/gpt-image-2','1024x1024','medium',2\.5,0\.625,4,1,15/);
  assert.match(correction,/gpt-image-2','1024x1024','medium',5,1\.25,8,2,30/);
  assert.match(sql,/p_input_text_tokens is null or p_input_image_tokens is null or p_image_output_tokens is null/);
  assert.match(sql,/p\.text_input_usd_per_million/);
  assert.match(sql,/p\.image_input_usd_per_million/);
  assert.match(sql,/p\.image_output_usd_per_million/);
});

test('unknown or ambiguous usage fails closed instead of becoming zero',()=>{
  assert.match(sql,/if not found then return null/);
  assert.match(sql,/if coalesce\(p_cached_input_tokens,0\)>0 then return null/);
  assert.match(sql,/returns NULL when any required usage or price is unavailable/);
  assert.doesNotMatch(sql,/coalesce\(.*estimated_cost.*0/);
});

test('cost view preserves its established column order and appends detailed usage',()=>{
  const estimate=sql.indexOf(') estimated_cost_usd,');
  const details=sql.search(/u\.input_text_tokens,u\.input_image_tokens,u\.cached_input_tokens,u\.image_output_tokens\r?\nfrom/);
  assert.ok(estimate>sql.indexOf('u.failure_stage,'));
  assert.ok(estimate<details);
  assert.doesNotMatch(sql,/select u\.\*,/);
});
