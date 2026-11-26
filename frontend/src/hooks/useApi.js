import { useCallback, useEffect, useState } from 'react';
import { apiJson } from '../shared/config/api';

// Small GET helper around the shared UmucoCore API client.
export function useApi(path) {
  const [state, setState] = useState({ data: null, loading: !!path, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    apiJson(path)
      .then((res) => alive && setState({ data: res.data ?? res, loading: false, error: null }))
      .catch((err) => alive && setState({ data: null, loading: false, error: err }));
    return () => { alive = false; };
  }, [path, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}
