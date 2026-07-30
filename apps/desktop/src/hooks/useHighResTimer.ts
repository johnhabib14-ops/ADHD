import { useCallback, useEffect, useRef, useState } from 'react';

export function useHighResTimer() {
  const [refreshRate, setRefreshRate] = useState<number | null>(null);
  const samples = useRef<number[]>([]);

  const estimateRefreshRate = useCallback(async (sampleFrames = 60) => {
    samples.current = [];
    await new Promise<void>((resolve) => {
      let last = performance.now();
      let count = 0;
      const tick = (now: number) => {
        samples.current.push(now - last);
        last = now;
        count += 1;
        if (count >= sampleFrames) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const intervals = samples.current.filter((v) => v > 0 && v < 50);
    if (!intervals.length) {
      setRefreshRate(60);
      return 60;
    }
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const hz = Math.round(1000 / mean);
    setRefreshRate(hz);
    return hz;
  }, []);

  useEffect(() => {
    void estimateRefreshRate();
  }, [estimateRefreshRate]);

  return { refreshRate, estimateRefreshRate, now: () => performance.now() };
}
