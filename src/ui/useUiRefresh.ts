import { useEffect, useState } from 'react';

/**
 * Re-renders the component every `ms` milliseconds. The simulation changes 10 times a second
 * without telling React, so UI that shows live numbers (flight strips) refreshes itself.
 */
export function useUiRefresh(ms: number) {
  const [, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount((c) => c + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}
