import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { completeGenerationRequest, resumableGenerationRequestId } from '../src/lib/generationRequest.js';

const read=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const migration=read('supabase/migrations/20261210000000_ai_cost_reliability.sql');
const provider=read('supabase/functions/story-ai/imageProviders/index.ts');
const catalog=read('supabase/functions/story-ai/imageProviders/catalog.js');
const openai=read('supabase/functions/story-ai/openai.ts');
const edge=read('supabase/functions/story-ai/index.ts');
const economics=read('src/pages/AdminAiEconomics.jsx');
const storyEditor=read('src/pages/StoryEditor.jsx');
const coverCreator=read('src/components/CoverCreator.jsx');
const characters=read('src/pages/Characters.jsx');

test('GPT Image standard API rates replace the accidental batch-rate estimates',()=>{
  assert.match(migration,/gpt-image-2','1024x1024','medium',5,1\.25,8,2,30/);
  assert.match(migration,/official-standard-2026-12-10/);
  assert.doesNotMatch(catalog,/estimatedCostUsd:\s*0\.04/);
});

test('provider dashboard and staff budgets reuse detailed token pricing',()=>{
  assert.match(provider,/estimate_ai_usage_cost_detailed/);
  assert.match(provider,/p_input_text_tokens: tokens\.textTokens/);
  assert.match(provider,/p_input_image_tokens: tokens\.imageTokens/);
  assert.match(provider,/p_cached_input_tokens: tokens\.cachedTokens/);
  assert.match(provider,/p_image_output_tokens: tokens\.outputImageTokens/);
  assert.match(migration,/reconcile_admin_ai_test_cost/);
  assert.match(edge,/reconcile_admin_ai_test_cost/);
  assert.match(migration,/unpriced_success_count/);
});

test('actual provider charges and live revenue remain explicitly unavailable',()=>{
  assert.match(migration,/'actual_provider_charges_usd',null/);
  assert.match(migration,/'actual_live_revenue_usd',null/);
  assert.match(migration,/'revenue_mode','STRIPE_TEST'/);
  assert.match(economics,/not OpenAI invoice totals/i);
  assert.match(economics,/not live revenue/i);
});

test('book economics separates complete incomplete and failed attempts',()=>{
  for(const field of ['complete_samples','incomplete_samples','failed_samples','avg_complete_cost_usd','avg_incomplete_cost_usd']) assert.match(migration,new RegExp(field));
  assert.match(migration,/successful_images>=s\.page_count/);
  assert.match(economics,/Complete.*Incomplete.*Failed/);
});

test('max quota margin uses plan allowances and only complete standard prices',()=>{
  assert.match(migration,/estimated_max_ai_cost_usd/);
  assert.match(migration,/standard_api_max_margin_per_subscription_usd/);
  assert.match(migration,/text_input_usd_per_million is not null/);
  assert.match(migration,/image_output_usd_per_million is not null/);
});

test('provider errors are classified without logging prompts or private input',()=>{
  for(const code of ['PROVIDER_REJECTED','PROVIDER_AUTH','PROVIDER_UNAVAILABLE','PROVIDER_QUOTA']) assert.match(openai,new RegExp(code));
  const log=openai.match(/console\.error\('OpenAI request failed'[^;]+/s)?.[0]||'';
  assert.doesNotMatch(log,/prompt|image|photo|body/i);
  assert.match(log,/requestId/);
});

test('browser refresh retries reuse one request id until successful completion',()=>{
  const values=new Map();
  const original=globalThis.window;
  globalThis.window={sessionStorage:{getItem:(key)=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:(key)=>values.delete(key)}};
  try{
    const first=resumableGenerationRequestId('repaint:story:page','same instructions');
    assert.equal(resumableGenerationRequestId('repaint:story:page','same instructions'),first);
    assert.notEqual(resumableGenerationRequestId('repaint:story:page','changed instructions'),first);
    const cover=resumableGenerationRequestId('cover:story','cover prompt');
    completeGenerationRequest('cover:story',cover);
    assert.notEqual(resumableGenerationRequestId('cover:story','cover prompt'),cover);
  }finally{globalThis.window=original;}
});

test('repaint cover and portrait flows pass stable retry ids and the server replays stored paths',()=>{
  for(const source of [storyEditor,coverCreator,characters]) assert.match(source,/resumableGenerationRequestId/);
  assert.match(edge,/select\('status,output_path'\)/);
  assert.match(edge,/replayed: true/);
  assert.match(migration,/image_generation_output_path_canonical_check/);
});
