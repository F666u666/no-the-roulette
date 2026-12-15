import { useEffect, useRef, type RefObject } from 'react';
import type { Fighter } from '../models/types';
import { FighterArt } from './Art';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { buildSkin, canAppeal, appealLength } from '../services/appeals';
import { createSurface } from '../services/skinSurface';

export type PoseMode = 'arrival' | 'preview' | 'idle' | 'still' | 'audition' | 'compare';
type Props = {
  fighter: Fighter;
  mode: PoseMode;
  delay?: number;
  speed?: number;
  time?: number;
  meter?: RefObject<HTMLInputElement | null>;
};

// The source image remains the fallback until the first rendered frame.
// Do not sample, persist, or reroll here. This component presents one actor.
export function AppealArt({ fighter, mode, delay = 0, speed = 1, time, meter }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const sample = useRef(time);
  const redraw = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    sample.current = time;
    redraw.current?.();
  }, [time]);
  useEffect(() => {
    if (mode === 'still' || reduce || !canAppeal(fighter.id)) return;
    const parent = mount.current;
    const image = parent?.querySelector('img');
    if (!parent || !image) return;
    let surface: ReturnType<typeof createSurface> = null;
    let frame = 0;
    let last = -Infinity;
    let started = 0;
    let paused = 0;
    let softwareOnly = false;
    let disposed = false;
    const skin = buildSkin(fighter.id);
    const clear = () => {
      cancelAnimationFrame(frame);
      surface?.canvas.removeEventListener('webglcontextlost', lose);
      surface?.release();
      surface = null;
      delete parent.dataset.playing;
    };
    const repeating = mode === 'audition';
    function tick(ms: number) {
      if (!surface || document.hidden || disposed) return;
      const elapsed = (ms - started) * speed;
      const t =
        sample.current ??
        (mode === 'idle' ? -1 : repeating ? ((elapsed + 160) % 2680) - 160 : elapsed);
      const active = t >= 0 && t <= appealLength;
      const interval = active ? (surface.canvas.dataset.renderer !== 'canvas' ? 0 : 31) : 49;
      if (ms - last >= interval || sample.current !== undefined) {
        last = ms;
        if (meter?.current && sample.current === undefined) {
          const next = String(Math.round(Math.max(0, Math.min(appealLength, t))));
          if (meter.current.value !== next) meter.current.value = next;
        }
        surface.render(skin.deform(t, sample.current === undefined ? elapsed * 0.001 : t * 0.001));
        parent!.dataset.playing = 'true';
      }
      if (sample.current === undefined) frame = requestAnimationFrame(tick);
    }
    function begin() {
      if (disposed) return;
      clear();
      surface = createSurface(parent!, image!, skin, softwareOnly);
      if (!surface) return;
      parent!.appendChild(surface.canvas);
      surface.canvas.addEventListener('webglcontextlost', lose);
      const now = performance.now();
      if (!started) started = now + delay;
      last = -Infinity;
      tick(now);
    }
    function lose(event: Event) {
      event.preventDefault();
      softwareOnly = true;
      begin();
    }
    function visibility() {
      cancelAnimationFrame(frame);
      if (document.hidden) {
        paused = performance.now();
        return;
      }
      if (paused && started) started += performance.now() - paused;
      paused = 0;
      last = -Infinity;
      tick(performance.now());
    }
    redraw.current = () => {
      cancelAnimationFrame(frame);
      tick(performance.now());
    };
    const resize =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (image.complete && image.naturalWidth) begin();
          })
        : undefined;
    if (resize) resize.observe(parent);
    else if (image.complete && image.naturalWidth) begin();
    image.addEventListener('load', begin);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      redraw.current = undefined;
      image.removeEventListener('load', begin);
      document.removeEventListener('visibilitychange', visibility);
      resize?.disconnect();
      clear();
    };
  }, [fighter.id, mode, delay, speed, reduce, meter]);
  return (
    <div ref={mount} className="art-source">
      <FighterArt fighter={fighter} />
    </div>
  );
}
