import { useEffect, useRef, useState, type RefObject } from 'react';
import { fighterById } from '../data/fighters';
import { assetUrl } from '../data/assetUrl';
import { FighterArt } from './Art';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  cutEnd,
  paintCut,
  plates,
  type Format,
  type PaintedFighter,
  type Plates,
} from '../services/cutIn';

import { getArt } from '../services/cutAssets';

type CutProps = {
  id: PaintedFighter;
  format: Format;
  mode?: 'loop' | 'play' | 'still';
  speed?: number;
  delay?: number;
  meter?: RefObject<HTMLInputElement | null>;
  time?: number;
};
export function IllustratedCut({
  id,
  format,
  mode = 'play',
  speed = 1,
  delay = 0,
  meter,
  time,
}: CutProps) {
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState('');
  const frozen = useRef(time);
  const paintNow = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    frozen.current = time;
    paintNow.current?.();
  }, [time]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const parent = el.parentElement;
    if (!parent) return;
    const still = reduced || mode === 'still';
    // A portrait not in motion can use the decoded poster without a canvas.
    if (still && format !== 'story') return;
    let frame = 0,
      loaded = false,
      disposed = false,
      start = performance.now(),
      paused = 0;
    let context: CanvasRenderingContext2D | null = null;
    let art: Plates | undefined;
    const finish = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const draw = (now: number) => {
      if (!context || !art || !el.width || !el.height || disposed || document.hidden) return;
      const elapsed = Math.max(0, (now - start - delay) * speed);
      const ms = still ? cutEnd : (frozen.current ?? (mode === 'loop' ? elapsed % 3020 : elapsed));
      const pose = Math.min(1560, ms);
      if (meter?.current && frozen.current === undefined) {
        const current = String(Math.round(Math.min(cutEnd, pose)));
        if (current !== meter.current.value) meter.current.value = current;
      }
      if (!loaded || ms <= 1600 || frozen.current !== undefined || still) {
        context.imageSmoothingQuality =
          pose >= 360 && pose < 640 ? 'medium' : pose >= 640 ? 'high' : 'low';
        paintCut(context, art, id, pose, el.width, el.height, format);
        if (!loaded) parent.dataset.ready = 'true';
        loaded = true;
      }
      if (!still && frozen.current === undefined && (mode === 'loop' || ms < 1560)) {
        frame = requestAnimationFrame(draw);
      }
    };
    function refresh() {
      finish();
      if (!el || !parent || !art || disposed || document.hidden) return;
      const w = parent.clientWidth,
        h = parent.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1), 1900 / w, 1020 / h);
      const width = Math.round(w * dpr),
        height = Math.round(h * dpr);
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
        loaded = false;
      }
      draw(performance.now());
    }
    function onVisibility() {
      if (document.hidden) {
        finish();
        paused = performance.now();
        return;
      }
      if (paused > 0) start += performance.now() - paused;
      paused = 0;
      refresh();
    }
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refresh) : null;
    resize?.observe(parent);
    document.addEventListener('visibilitychange', onVisibility);
    void getArt(id)
      .then((plates) => {
        if (disposed) return;
        context = el.getContext('2d', { alpha: false });
        if (!context) return;
        art = plates;
        // Rehearsals on a cold connection start after decoding. A real draw
        // keeps the clock of the live result, including audio and skip.
        if (mode === 'loop' || meter) start = performance.now();
        refresh();
      })
      .catch(() => {
        if (!disposed) delete parent.dataset.ready;
      });
    paintNow.current = refresh;
    return () => {
      disposed = true;
      finish();
      paintNow.current = undefined;
      resize?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      delete parent.dataset.ready;
    };
  }, [id, mode, speed, delay, format, meter, reduced]);
  return (
    <div className="illustrated-cut" data-actor={id} data-format={format} aria-hidden="true">
      {failed === id ? (
        <FighterArt fighter={fighterById[id]} />
      ) : (
        <img
          className="cut-still"
          data-fighter-id={id}
          src={assetUrl(plates(id).art)}
          draggable={false}
          alt=""
          onError={() => fail(id)}
        />
      )}
      <canvas ref={canvas} />
    </div>
  );
}
