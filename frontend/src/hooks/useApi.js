import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../api/client';

// GET helper with loading/error state and a retry. Stale responses from older params are ignored.
export function useApi(url, params, { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const key = JSON.stringify(params || {});

  const load = useCallback(() => {
    if (!enabled) return;
    const id = ++seq.current;
    setLoading(true);
    setError('');
    api
      .get(url, { params })
      .then((r) => id === seq.current && setData(r.data))
      .catch((e) => id === seq.current && setError(errorMessage(e)))
      .finally(() => id === seq.current && setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key, enabled]);

  useEffect(load, [load]);
  return { data, loading, error, reload: load, setData };
}

export function useCountUp(target, duration = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (target == null || Number.isNaN(Number(target))) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setV(Number(target));
    const start = performance.now();
    const from = 0;
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      setV(from + (Number(target) - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
