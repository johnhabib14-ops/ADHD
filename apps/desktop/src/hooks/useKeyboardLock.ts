import { useEffect } from 'react';

/** Prevent scrolling and default Space/arrow behavior during administration. */
export function useKeyboardLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key)) {
        e.preventDefault();
      }
    };
    const onWheel = (e: WheelEvent) => e.preventDefault();
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('wheel', onWheel);
      document.body.style.overflow = '';
    };
  }, [active]);
}
