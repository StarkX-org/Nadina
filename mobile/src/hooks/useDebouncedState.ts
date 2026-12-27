import { useCallback, useEffect, useState } from 'react';

/**
 * A value plus a copy of it that follows after `delayMs` of no changes.
 * `reset` sets both at once, e.g. when clearing a search, so nothing waits on the timer.
 */
export function useDebouncedState<T>(initial: T, delayMs: number) {
  const [value, setValue] = useState(initial);
  const [debounced, setDebounced] = useState(initial);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  const reset = useCallback((next: T) => {
    setValue(next);
    setDebounced(next);
  }, []);

  return { value, setValue, debounced, reset };
}
