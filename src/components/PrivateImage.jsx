import React, { useEffect, useRef, useState } from 'react';
import { Image } from '@/components/ui/image';
import { getPrivateImageUrl, renewPrivateImageUrl } from '@/services/storage';

export default function PrivateImage({ bucket, path, refreshKey = '', fallback = null, onError = undefined, ...props }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const renewed = useRef(false);

  useEffect(() => {
    let active = true;
    setUrl('');
    setFailed(false);
    renewed.current = false;
    if (!path) return () => { active = false; };
    getPrivateImageUrl(bucket, path)
      .then((signedUrl) => {
        if (!active) return;
        setUrl(signedUrl);
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [bucket, path, refreshKey]);

  async function handleError(event) {
    if (!renewed.current && path) {
      renewed.current = true;
      try {
        setUrl(await renewPrivateImageUrl(bucket, path));
        return;
      } catch {
        // Fall through to the normal unavailable-image state.
      }
    }
    setFailed(true);
    onError?.(event);
  }

  if (!path || failed || !url) return fallback;
  return <Image {...props} src={url} onError={handleError} />;
}
