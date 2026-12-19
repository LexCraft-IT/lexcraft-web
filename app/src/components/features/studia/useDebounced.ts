import { useEffect, useState } from 'react';

/** The value after `ms` of quiet, and a way to settle it at once (clearing the filters must not wait for the old text to expire). */
export function useDebounced<T>(value: T, ms: number): [T, (next: T) => void] {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return [settled, setSettled];
}
