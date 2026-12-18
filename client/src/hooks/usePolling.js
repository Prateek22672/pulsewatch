import { useCallback, useEffect, useState } from 'react';

// Loads data, then loads it again every intervalMs. Keeps the last good data on errors.
// `load` must be stable (module function or useCallback), or polling restarts every render.
export function usePolling(load, intervalMs = 10000) {
  const [state, setState] = useState({ data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function run() {
      try {
        const data = await load();
        if (!cancelled) setState({ data, error: null });
      } catch (error) {
        if (!cancelled) setState((previous) => ({ data: previous.data, error }));
      }
      // Schedule the next load only after this one ends, so requests never pile up.
      if (!cancelled) timer = setTimeout(run, intervalMs);
    }
    run();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [load, intervalMs, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, loading: !state.data && !state.error, reload };
}
