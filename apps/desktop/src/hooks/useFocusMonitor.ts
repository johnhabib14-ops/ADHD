import { useEffect, useState } from 'react';

export function useFocusMonitor(active: boolean) {
  const [focused, setFocused] = useState(true);
  const [lossCount, setLossCount] = useState(0);

  useEffect(() => {
    if (!active) return;
    const onBlur = () => {
      setFocused(false);
      setLossCount((c) => c + 1);
    };
    const onFocus = () => setFocused(true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [active]);

  return { focused, lossCount, focusStatus: focused ? 'focused' : 'blurred' as const };
}
