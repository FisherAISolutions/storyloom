import { modelDefinition, supportsCapabilities } from './catalog.js';

export function selectImageProviders({ mode, providers, requiredCapabilities, allowPaidFallback, isPayingCustomer }) {
  const enabled = providers
    .filter((entry) => entry.enabled && entry.available !== false)
    .map((entry) => ({ ...entry, definition: modelDefinition(entry.provider, entry.model) }))
    .filter((entry) => supportsCapabilities(entry.definition, requiredCapabilities))
    .filter((entry) => entry.remainingRequests == null || entry.remainingRequests > 0)
    .filter((entry) => entry.remainingNeurons == null || entry.definition.estimatedNeurons == null || entry.remainingNeurons >= entry.definition.estimatedNeurons)
    .filter((entry) => !entry.definition.paid || entry.remainingSpendUsd == null || entry.remainingSpendUsd >= entry.definition.reservationCostUsd);

  if (mode === 'openai_only') return enabled.filter((entry) => entry.provider === 'openai').slice(0, 1);
  // Free-first and manual Cloudflare trials require an explicit server-side staff entitlement.
  if (['manual', 'free_first'].includes(mode) && isPayingCustomer !== false) {
    return enabled.filter(entry => entry.provider === 'openai').slice(0, 1);
  }
  if (mode === 'manual') {
    const primary = providers.filter(row => row.enabled).sort((a,b) => a.priority - b.priority || a.provider.localeCompare(b.provider))[0];
    return enabled.filter(entry => entry.provider === primary?.provider).slice(0, 1);
  }
  if (mode !== 'free_first') return [];

  // Disabling Cloudflare must not turn a staff test into a paid request.
  if (!providers.some(row => row.provider === 'cloudflare' && row.enabled && !row.blocked)) return [];
  return enabled
    .filter((entry) => !entry.definition.paid || (allowPaidFallback && entry.allowPaidFallback && entry.remainingSpendUsd != null))
    .sort((a, b) => Number(a.definition.paid) - Number(b.definition.paid) || a.priority - b.priority);
}

export function isRetryableProviderFailure(error) {
  return ['PROVIDER_QUOTA', 'PROVIDER_UNAVAILABLE', 'RATE_LIMIT'].includes(error?.providerCode);
}
