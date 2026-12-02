import { getSupabaseClient } from '@/lib/supabase';
import { requireAuthenticatedUser } from '@/services/auth';
import { ServiceError, requireId, toServiceError } from '@/services/errors';

export const STORAGE_BUCKETS = Object.freeze({
  CHARACTER_PHOTOS: 'character-photos',
  CHARACTER_IMAGES: 'character-images',
  STORY_IMAGES: 'story-images',
});

const ALLOWED_BUCKETS = new Set(Object.values(STORAGE_BUCKETS));
// Keep private-media bearer URLs short-lived so an entitlement revocation takes
// effect promptly even when a URL was signed immediately before the revocation.
const PRIVATE_SIGNED_URL_TTL_SECONDS = 60;
const CACHE_SAFETY_WINDOW_MS = 10_000;
const signedUrlCache = new Map();
const signedUrlRequests = new Map();
const displayUrlCache = new Map();
const IMAGE_EXTENSIONS = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

function matchesImageSignature(bytes, type) {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (type === 'image/webp') {
    return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  }
  return false;
}

function requireBucket(bucket) {
  if (!ALLOWED_BUCKETS.has(bucket)) {
    throw new ServiceError('VALIDATION', 'Unsupported storage bucket.');
  }
  return bucket;
}

function requireOwnedPath(path, userId) {
  const normalized = requireId(path, 'Storage path').replace(/^\/+/, '');
  const segments = normalized.split('/');
  if (
    segments.length < 3
    || segments.some((segment) => !segment || segment === '.' || segment === '..')
    || normalized.includes('\\')
    || /[\u0000-\u001f\u007f]/.test(normalized)
  ) {
    throw new ServiceError('VALIDATION', 'Storage path is malformed.');
  }
  if (segments[0] !== userId) {
    throw new ServiceError('PERMISSION_DENIED', 'The storage path is outside your private namespace.');
  }
  return normalized;
}

/** Clear private URL state on logout or authenticated-user changes in Phase 4. */
export function clearSignedUrlCache() {
  signedUrlCache.clear();
  signedUrlRequests.clear();
  displayUrlCache.clear();
}

function privateCacheKey(userId, bucket, path) {
  return `${userId}:${bucket}:${path}`;
}

export function invalidatePrivateImageUrl(bucket, path) {
  const safeBucket = requireBucket(bucket);
  const safePath = requireId(path, 'Storage path').replace(/^\/+/, '');
  const suffix = `:${safeBucket}:${safePath}`;
  for (const key of signedUrlCache.keys()) if (key.endsWith(suffix)) signedUrlCache.delete(key);
  for (const key of signedUrlRequests.keys()) if (key.endsWith(suffix)) signedUrlRequests.delete(key);
  for (const key of displayUrlCache.keys()) if (key.endsWith(suffix)) displayUrlCache.delete(key);
}

async function createCachedSignedUrl(userId, bucket, path, expiresIn) {
  const cacheKey = privateCacheKey(userId, bucket, path);
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  const pending = signedUrlRequests.get(cacheKey);
  if (pending) return pending;

  const request = (async () => {
    const { data, error } = await getSupabaseClient()
      .storage
      .from(bucket)
      .createSignedUrl(path, expiresIn);

    if (error || !data?.signedUrl) throw toServiceError(error, 'Signed URL creation', { storage: true });

    signedUrlCache.set(cacheKey, {
      url: data.signedUrl,
      expiresAt: Date.now() + expiresIn * 1000 - CACHE_SAFETY_WINDOW_MS,
    });
    return data.signedUrl;
  })();
  signedUrlRequests.set(cacheKey, request);
  try {
    return await request;
  } finally {
    if (signedUrlRequests.get(cacheKey) === request) signedUrlRequests.delete(cacheKey);
  }
}

export async function getSignedUrl(bucket, path, expiresIn = PRIVATE_SIGNED_URL_TTL_SECONDS) {
  const safeBucket = requireBucket(bucket);
  if (!Number.isInteger(expiresIn) || expiresIn !== PRIVATE_SIGNED_URL_TTL_SECONDS) {
    throw new ServiceError('VALIDATION', 'Private signed URLs must use the 60-second lifetime.');
  }

  const user = await requireAuthenticatedUser();
  const safePath = requireOwnedPath(path, user.id);
  return createCachedSignedUrl(user.id, safeBucket, safePath, expiresIn);
}

/**
 * Return one stable URL for an image during the current authenticated browser
 * session. A loaded image may keep using its URL after the bearer token expires;
 * if the browser actually needs the object again, PrivateImage renews on error.
 */
export async function getPrivateImageUrl(bucket, path) {
  const safeBucket = requireBucket(bucket);
  const user = await requireAuthenticatedUser();
  const safePath = requireOwnedPath(path, user.id);
  const cacheKey = privateCacheKey(user.id, safeBucket, safePath);
  const cached = displayUrlCache.get(cacheKey);
  if (cached) return cached;
  const url = await createCachedSignedUrl(user.id, safeBucket, safePath, PRIVATE_SIGNED_URL_TTL_SECONDS);
  displayUrlCache.set(cacheKey, url);
  return url;
}

export async function renewPrivateImageUrl(bucket, path) {
  invalidatePrivateImageUrl(bucket, path);
  return getPrivateImageUrl(bucket, path);
}

export async function download(bucket, path) {
  const safeBucket = requireBucket(bucket);
  const user = await requireAuthenticatedUser();
  const safePath = requireOwnedPath(path, user.id);
  const { data, error } = await getSupabaseClient().storage.from(safeBucket).download(safePath);
  if (error) throw toServiceError(error, 'File download', { storage: true });
  return data;
}

export async function upload(bucket, path, file, options = {}) {
  const safeBucket = requireBucket(bucket);
  const user = await requireAuthenticatedUser();
  const safePath = requireOwnedPath(path, user.id);
  if (!file) throw new ServiceError('VALIDATION', 'A file is required.');

  const { data, error } = await getSupabaseClient().storage.from(safeBucket).upload(safePath, file, {
    cacheControl: options.cacheControl || '3600',
    contentType: options.contentType,
    upsert: options.upsert === true,
  });
  if (error) throw toServiceError(error, 'File upload', { storage: true });
  invalidatePrivateImageUrl(safeBucket, safePath);
  return data.path;
}

export async function remove(bucket, path) {
  const safeBucket = requireBucket(bucket);
  const user = await requireAuthenticatedUser();
  const safePath = requireOwnedPath(path, user.id);
  const { data, error } = await getSupabaseClient().storage.from(safeBucket).remove([safePath]);
  if (error) throw toServiceError(error, 'File removal', { storage: true });
  invalidatePrivateImageUrl(safeBucket, safePath);
  return data;
}

function requireImageType(type) {
  const extension = IMAGE_EXTENSIONS[type?.toLowerCase()];
  if (!extension) throw new ServiceError('VALIDATION', 'Only JPEG, PNG, and WebP images are supported.');
  return extension;
}

async function ownedImagePath(suffix, type) {
  const user = await requireAuthenticatedUser();
  return `${user.id}/${suffix}.${requireImageType(type)}`;
}

export async function uploadCharacterPhoto(characterId, file) {
  const id = requireId(characterId, 'Character ID');
  if (!file) throw new ServiceError('VALIDATION', 'A photo is required.');
  requireImageType(file.type);
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
    throw new ServiceError('VALIDATION', 'The photo must be no larger than 10 MB.');
  }
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!matchesImageSignature(header, file.type.toLowerCase())) {
    throw new ServiceError('VALIDATION', 'The photo contents do not match its image type.');
  }
  const path = await ownedImagePath(`${id}/original`, file.type);
  return upload(STORAGE_BUCKETS.CHARACTER_PHOTOS, path, file, { contentType: file.type, upsert: true });
}

export const getCharacterPhotoUrl = (path, expiresIn) =>
  getSignedUrl(STORAGE_BUCKETS.CHARACTER_PHOTOS, path, expiresIn);

export const getCharacterImageUrl = (path, expiresIn) =>
  getSignedUrl(STORAGE_BUCKETS.CHARACTER_IMAGES, path, expiresIn);

export const getStoryImageUrl = (path, expiresIn) =>
  getSignedUrl(STORAGE_BUCKETS.STORY_IMAGES, path, expiresIn);
