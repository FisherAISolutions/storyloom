function storage() {
  try { return window.sessionStorage; } catch { return null; }
}

export function resumableGenerationRequestId(key, fingerprint) {
  const store = storage();
  if (!store) return crypto.randomUUID();
  const storageKey = `immagined:generation:${key}`;
  try {
    const existing = JSON.parse(store.getItem(storageKey) || 'null');
    if (existing?.fingerprint === fingerprint && typeof existing?.requestId === 'string') return existing.requestId;
  } catch {}
  const requestId = crypto.randomUUID();
  store.setItem(storageKey, JSON.stringify({ fingerprint, requestId }));
  return requestId;
}

export function completeGenerationRequest(key, requestId) {
  const store = storage();
  if (!store) return;
  const storageKey = `immagined:generation:${key}`;
  try {
    const existing = JSON.parse(store.getItem(storageKey) || 'null');
    if (existing?.requestId === requestId) store.removeItem(storageKey);
  } catch { store.removeItem(storageKey); }
}
