import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configuredImageModel, DEFAULT_IMAGE_MODEL } from '../supabase/functions/story-ai/imageProviders/catalog.js';
import { selectImageProviders } from '../supabase/functions/story-ai/imageProviders/selection.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const flare = 'gpt-image-2.6-flare';
const model = 'gpt-image-2.6-sunburst';
test('only server-approved models can run, including portraits and rollback', () => {
  assert.equal(DEFAULT_IMAGE_MODEL, 'gpt-image-2');
  assert.equal(configuredImageModel('  ', null), 'gpt-image-2');
  assert.equal(configuredImageModel('gpt-image-2', flare), flare);
  assert.equal(configuredImageModel(flare, model), model);
  assert.equal(configuredImageModel(' '+flare+' ', null), flare);
  assert.equal(configuredImageModel(undefined, 'gpt-image-2'), 'gpt-image-2');
  const select = (id, remainingSpendUsd) => selectImageProviders({
    mode: 'openai_only', requiredCapabilities: ['text_to_image','image_edit','single_reference','large_reference'],
    providers: [{ provider: 'openai', enabled: true, model: id, remainingSpendUsd }],
  });
  assert.equal(select(flare, 1)[0].model, flare);
  assert.equal(select(model, 1)[0].model, model);
  assert.equal(select(model, 0).length, 0);
  assert.equal(select('gpt-image-2', 1).length, 1);
  assert.equal(select('unapproved', 1).length, 0);
});

test('new price row is separate; legacy requests are never rewritten', () => {
  const sql = read('supabase/migrations/20261226000000_openai_image_sunburst.sql');
  assert.match(sql, /'gpt-image-2.6-sunburst','1024x1024','medium',5,1\.25,8,2,30/);
  assert.match(sql, /p_model_key in \('gpt-image-2','gpt-image-2.6-sunburst','gpt-image-2.6-flare'\)/);
  assert.match(sql, /'gpt-image-2.6-flare','1024x1024','medium',5,1\.25,8,2,30/);
  assert.match(sql, /OWNER_REQUIRED/);
  assert.doesNotMatch(sql, /update public\.image_provider_settings set model_key/i);
  assert.doesNotMatch(sql, /update public\.(ai_usage|ai_provider_pricing|image_provider_events)|delete from public\.(?!image_provider_holds\b)/i);
});

test('provider selection, API and failure telemetry share the attempted model', () => {
  const router = read('supabase/functions/story-ai/imageProviders/index.ts');
  const edge = read('supabase/functions/story-ai/index.ts');
  assert.match(router, /generateOpenAiImage\(input.prompt, input.references\?\.\[0\], candidate.model, input.startedAt\)/);
  assert.match(router, /input.onAttempt\(candidate.model\)/);
  assert.equal(edge.match(/requestId: correlationId, startedAt, onAttempt \}\)/g)?.length, 3);
  assert.match(edge, /model: attemptedModel \|\|/);
});

test('mocked Images API keeps medium square PNG, private edits and no timeout retry', async () => {
  const { default: ts } = await import('typescript');
  const { runInNewContext } = await import('node:vm');
  const exports = {};
  const calls = [];
  const source = read('supabase/functions/story-ai/openai.ts');
  const js = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS });
  class MockError extends Error {
    constructor(code, message, status) { super(message); this.code = code; this.status = status; }
  }
  const context = {
    performance: { now: () => 15000 },
    exports, require: () => ({ AppError: MockError, LIMITS: { IMAGE_BYTES: 1024 } }),
    Deno: { env: { get: () => 'mock' } }, Blob, FormData, atob, console,
    AbortSignal: { timeout: ms => ({ ms, aborted: false }) },
    fetch: async (url, init) => {
      assert.equal(init.signal.ms, calls.length === 1 ? 105000 : 120000);
      calls.push([url, init.body]);
      if (calls.length === 3) { init.signal.aborted = true; throw new Error('timeout'); }
      return { ok: true, json: async () => ({ data: [{ b64_json: 'iVBORw0KGgo=' }], usage: { output_tokens: 1000 } }) };
    },
  };
  runInNewContext(js, context);
  const image = await exports.generateImage('scene', undefined, model);
  const portrait = await exports.generateImage('portrait', new Blob(['reference'], { type: 'image/png' }), model, 0);
  assert.equal(image.model, model);
  assert.equal(portrait.usage.output_tokens, 1000);
  assert.ok(calls[0][0].endsWith('/images/generations'));
  assert.ok(calls[1][0].endsWith('/images/edits'));
  const form = calls[1][1];
  assert.equal(form.has('store'), false);
  assert.equal(form.has('previous_request_id'), false);
  assert.equal(form.get('image').type, 'image/png');
  assert.equal(form.get('image').size, 9);
  for (const body of [JSON.parse(calls[0][1]), Object.fromEntries(form)]) {
    assert.equal(body.model, model);
    assert.equal(body.size, '1024x1024');
    assert.equal(body.quality, 'medium');
    assert.equal(body.output_format, 'png');
    for (const key of ['input_fidelity','previous_request_id','complexity','response_format']) assert.ok(!(key in body));
  }
  await assert.rejects(exports.generateImage('timeout', undefined, model), { status: 504 });
  await assert.rejects(exports.generateImage('too late', undefined, model, -106000), { status: 504 });
  assert.equal(calls.length, 3);
});
