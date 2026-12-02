import { useEffect, useState } from 'react';
import api from '../services/api.js';

/**
 * Private request images come from an authenticated API route, so a plain
 * <img src="..."> cannot load them: the JWT lives in localStorage and browsers
 * do not attach it to image requests. Fetch the bytes through the API client
 * and display an object URL instead. The URL is revoked on unmount or when the
 * path changes, so nothing leaks between requests.
 */
export default function ProtectedImage({ path, alt = '' }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    if (!path) {
      setSrc('');
      return undefined;
    }
    let cancelled = false;
    let objectUrl = '';
    api.get(path.replace(/^\/api/, ''), { responseType: 'blob' })
      .then((response) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(response.data);
        setSrc(objectUrl);
      })
      .catch(() => {
        // A file lost with an ephemeral container is simply not shown.
        if (!cancelled) setSrc('');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  if (!src) return null;
  return <img src={src} alt={alt} />;
}
