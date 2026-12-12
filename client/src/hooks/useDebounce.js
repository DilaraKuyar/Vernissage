// Returns the value only after it stopped changing for "delay" ms (used for search boxes, 300 ms).
import { useEffect, useState } from 'react';

export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    // A new value before the time is up cancels the old timer
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
