import { useSyncExternalStore } from 'react';

// Respond to a live iOS Accessibility setting change, even mid-spin.
const query = '(prefers-reduced-motion: reduce)';
const read = () => window.matchMedia?.(query).matches ?? false;
function subscribe(listener: () => void) {
  const preference = window.matchMedia?.(query);
  preference?.addEventListener('change', listener);
  return () => preference?.removeEventListener('change', listener);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, read, () => true);
}
