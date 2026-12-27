export const IMAGE_PROVIDER_MODES = ['openai_only', 'free_first', 'manual'];

export const DEFAULT_IMAGE_MODEL = 'gpt-image-2';

export function configuredImageModel(override, savedModel) {
  return savedModel || override?.trim() || DEFAULT_IMAGE_MODEL;
}

function openAiDefinition(model) {
  return {
    provider: 'openai', model, paid: true,
    capabilities: ['text_to_image', 'image_edit', 'single_reference', 'large_reference'],
    // Used only as a conservative pre-request spending-limit reservation.
    // Post-request reporting uses provider token usage and ai_provider_pricing.
    reservationCostUsd: 0.08, estimatedCostUsd: null, estimatedNeurons: null,
  };
}

export const IMAGE_MODELS = Object.freeze({
  [`openai:${DEFAULT_IMAGE_MODEL}`]: openAiDefinition(DEFAULT_IMAGE_MODEL),
  'openai:gpt-image-2.6-flare': openAiDefinition('gpt-image-2.6-flare'),
  'openai:gpt-image-2.6-sunburst': openAiDefinition('gpt-image-2.6-sunburst'),
  'cloudflare:@cf/black-forest-labs/flux-1-schnell': {
    provider: 'cloudflare', model: '@cf/black-forest-labs/flux-1-schnell', paid: false,
    capabilities: ['text_to_image'], estimatedCostUsd: 0.0006336, estimatedNeurons: 57.6,
  },
  'cloudflare:@cf/black-forest-labs/flux-2-klein-4b': {
    provider: 'cloudflare', model: '@cf/black-forest-labs/flux-2-klein-4b', paid: false,
    capabilities: ['text_to_image', 'image_edit', 'single_reference'], estimatedCostUsd: 0.001148, estimatedNeurons: 104.2,
  },
  'cloudflare:@cf/black-forest-labs/flux-2-klein-9b': {
    provider: 'cloudflare', model: '@cf/black-forest-labs/flux-2-klein-9b', paid: false,
    capabilities: ['text_to_image', 'image_edit', 'single_reference', 'multiple_references'], estimatedCostUsd: 0.015, estimatedNeurons: 1363.64,
  },
  'cloudflare:@cf/leonardo/lucid-origin': {
    provider: 'cloudflare', model: '@cf/leonardo/lucid-origin', paid: false,
    capabilities: ['text_to_image'], estimatedCostUsd: 0.030624, estimatedNeurons: 2784,
  },
  'cloudflare:@cf/leonardo/phoenix-1.0': {
    provider: 'cloudflare', model: '@cf/leonardo/phoenix-1.0', paid: false,
    capabilities: ['text_to_image'], estimatedCostUsd: 0.02552, estimatedNeurons: 2320,
  },
});

export function modelDefinition(provider, model) {
  const key = `${provider}:${model}`;
  return Object.hasOwn(IMAGE_MODELS, key) ? IMAGE_MODELS[key] : null;
}

export function supportsCapabilities(definition, required = []) {
  return Boolean(definition) && required.every((capability) => definition.capabilities.includes(capability));
}

