import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

const integer = (value: number) => String(Math.round(value));

export function AnimatedNumber({
  value,
  format = integer,
}: {
  value: number;
  format?: (value: number) => string;
}) {
  const reducedMotion = useReducedMotion();
  const [visual, setVisual] = useState(0);

  const current = useRef(0);
  useEffect(() => {
    if (reducedMotion) {
      current.current = value;
      return;
    }
    const from = current.current;
    if (from === value) {
      const sync = requestAnimationFrame(() => setVisual(value));
      return () => cancelAnimationFrame(sync);
    }
    let id: number;
    const started = performance.now();
    const tick = (time: number) => {
      const progress = Math.max(0, Math.min((time - started) / 740, 1));
      current.current =
        progress === 1 ? value : from + (value - from) * (1 - 2 ** (-10 * progress));
      setVisual(current.current);
      if (progress < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value, reducedMotion]);

  return (
    <span className="count-up">
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">
        {format(reducedMotion ? value : Number.isInteger(value) ? Math.round(visual) : visual)}
      </span>
    </span>
  );
}
