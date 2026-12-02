import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('private images do not poll or rotate signed URLs while idle', async () => {
  const source = await read('src/components/PrivateImage.jsx');
  assert.doesNotMatch(source, /setTimeout|setInterval|45_000/);
  assert.match(source, /getPrivateImageUrl\(bucket, path\)/);
  assert.match(source, /renewPrivateImageUrl\(bucket, path\)/);
});

test('private media requests are deduplicated and cleared between users', async () => {
  const storage = await read('src/services/storage.js');
  const auth = await read('src/services/auth.js');
  const context = await read('src/lib/AuthContext.jsx');

  assert.match(storage, /const signedUrlRequests = new Map\(\)/);
  assert.match(storage, /const displayUrlCache = new Map\(\)/);
  assert.match(storage, /if \(pending\) return pending/);
  assert.match(storage, /displayUrlCache\.clear\(\)/);
  assert.match(auth, /if \(authenticatedUserRequest\) return authenticatedUserRequest/);
  assert.match(context, /clearSignedUrlCache\(\)/);
});

test('legitimate regenerated assets invalidate only their private cache entry', async () => {
  const editor = await read('src/pages/StoryEditor.jsx');
  const cover = await read('src/components/CoverCreator.jsx');
  const storage = await read('src/services/storage.js');

  assert.match(storage, /export function invalidatePrivateImageUrl/);
  assert.match(editor, /invalidatePrivateImageUrl\(STORAGE_BUCKETS\.STORY_IMAGES, imagePath\)/);
  assert.match(editor, /_imageRevision: revision/);
  assert.match(cover, /invalidatePrivateImageUrl\(STORAGE_BUCKETS\.STORY_IMAGES, result\.cover_image_path\)/);
});

test('reader preloading stays bounded and reuses stable private image URLs', async () => {
  const reader = await read('src/components/storybook/InteractiveStorybookReader.jsx');
  assert.match(reader, /\[current-2,current-1,current,current\+1,current\+2\]/);
  assert.match(reader, /getPrivateImageUrl\(STORAGE_BUCKETS\.STORY_IMAGES,page\.image_path\)/);
  assert.doesNotMatch(reader, /getStoryImageUrl/);
});
