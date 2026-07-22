import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * useReducedMotion — true când userul a activat „Reduce Motion" în setările OS (a11y).
 *
 * Regula (Emil): reduced = fewer & gentler, NU zero. Păstrezi opacity/culoarea,
 * elimini DOAR mișcarea (transform/translate/scale). Vezi PressableScale (scoate scale)
 * și Toast (păstrează fade-ul, scoate translateY). Skeleton își îngheață deja pulsul.
 *
 * Implementare: o SINGURĂ subscripție nativă la nivel de modul (PressableScale are zeci
 * de instanțe în liste — nu vrem un listener nativ per instanță).
 */
let current = false;
let initialized = false;
const listeners = new Set<(v: boolean) => void>();

function ensureInit() {
  if (initialized) return;
  initialized = true;
  AccessibilityInfo.isReduceMotionEnabled().then((v) => {
    current = v;
    listeners.forEach((l) => l(v));
  });
  AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
    current = v;
    listeners.forEach((l) => l(v));
  });
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(current);
  useEffect(() => {
    ensureInit();
    const l = (v: boolean) => setReduced(v);
    listeners.add(l);
    setReduced(current);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return reduced;
}
