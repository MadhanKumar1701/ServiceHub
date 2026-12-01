import { useCallback, useEffect, useRef, useState } from 'react';
import { apiMessage } from '../services/api.js';

/**
 * Runs an async loader and exposes data/loading/error plus a reload function.
 * The loader is captured on the first render for the given deps.
 */
export default function useApi(loader, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await loaderRef.current();
      setData(result);
      return result;
    } catch (err) {
      setError(apiMessage(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { data, loading, error, reload: run, setData };
}
