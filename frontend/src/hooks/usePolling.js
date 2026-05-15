import { useEffect, useRef, useCallback } from "react";

/**
 * Polls a function at a given interval until stopCondition returns true.
 */
export function usePolling(fn, intervalMs, { stopCondition, enabled = true } = {}) {
  const timerRef = useRef(null);
  const fnRef = useRef(fn);
  const stopRef = useRef(stopCondition);

  fnRef.current = fn;
  stopRef.current = stopCondition;

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const tick = async () => {
      const result = await fnRef.current();
      if (stopRef.current && stopRef.current(result)) {
        stop();
      }
    };

    tick();
    timerRef.current = setInterval(tick, intervalMs);
    return stop;
  }, [enabled, intervalMs, stop]);

  return { stop };
}
