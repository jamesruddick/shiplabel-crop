import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

// The browser restores scroll on reload and back/forward; only in-app links need a reset.
export function useScrollReset(): void {
  const { key } = useLocation();
  const type = useNavigationType();
  const last = useRef(key);

  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [key, type]);
}
