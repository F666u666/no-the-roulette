import { getFraming } from '../data/framing';
import { useEffect, useRef } from 'react';
import type { Fighter } from '../models/types';
import { entranceFor } from '../services/casting';
import { canAppeal } from '../services/appeals';
import { AppealArt } from './AppealArt';
import { FighterArt } from './Art';

// A finite localised splash of metal sparks. Fixed initial velocities and
// time-based ballistic arcs keep the landing consistent across refresh rates.
function FloorSparks({ blue, boost, delay }: { blue: boolean; boost: boolean; delay: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.globalCompositeOperation = 'lighter';
    const dots = Array.from({ length: boost ? 70 : 42 }, (_, i) => ({
      x: w * (0.41 + ((i * 37) % 100) * 0.0018),
      vx: (i % 2 ? 1 : -1) * w * (0.095 + ((i * 61) % 100) * 0.0055),
      vy: -h * (0.35 + ((i * 39) % 100) * 0.014),
      gravity: h * (2.8 + ((i * 13) % 100) * 0.048),
      delay: 0.072 + 0.0015 * ((i * 29) % 100),
      life: 0.4 + 0.0038 * ((i * 47) % 100),
      color: i % 4 === 0 ? '#f0eeee' : boost ? '#ffd594' : blue ? '#65c9ff' : '#ff6357',
    }));
    const start = performance.now() + delay;
    let frame = 0;
    function update(ms: number) {
      const t = (ms - start) * 0.001;
      ctx!.clearRect(0, 0, w, h);
      for (const p of dots) {
        const age = t - p.delay;
        if (age < 0 || age > p.life) continue;
        const hit = (-2 * p.vy) / p.gravity;
        const bounce = age > hit;
        const a = bounce ? age - hit : age;
        const v = bounce ? p.vy * 0.28 : p.vy;
        const x = p.x + p.vx * age,
          y = h * 0.76 + v * a + 0.5 * p.gravity * a * a;
        if (y > h * 0.78) continue;
        ctx!.globalAlpha = (1 - age / p.life) * (bounce ? 0.53 : 1);
        ctx!.strokeStyle = p.color;
        ctx!.lineWidth = Math.min(2, Math.max(0.8, w / 620));
        ctx!.beginPath();
        ctx!.moveTo(x, y);
        ctx!.lineTo(x - p.vx * 0.032, y - (v + p.gravity * a) * 0.032);
        ctx!.stroke();
      }
      if (t < 1.05) frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [blue, boost, delay]);
  return <canvas className="ground-fx" ref={ref} />;
}

export function StageArt({
  fighter,
  blue = false,
  mode = 'preview',
  perfect = false,
  small = false,
  delay = 0,
  tempo = 1,
}: {
  fighter: Fighter;
  blue?: boolean;
  mode?: 'preview' | 'arrival' | 'idle' | 'still';
  perfect?: boolean;
  small?: boolean;
  delay?: number;
  tempo?: number;
}) {
  const [, , , cx, base, coverage] = getFraming(fighter.id);
  const adjustment = {
    '--entrance-delay': delay + 'ms',
    '--body-zoom': Math.max(0.93, Math.min(1.04, Math.pow(34 / coverage, 0.14))),
    '--balance': Math.max(-3, Math.min(3, (50 - cx) * 0.4)) + '%',
    '--ground': Math.min(2, 99 - base) + '%',
  } as React.CSSProperties;
  const performanceEnabled = canAppeal(fighter.id) && !small && mode !== 'still';
  return (
    <div
      style={adjustment}
      data-appeal={performanceEnabled}
      className="talent"
      aria-hidden="true"
      data-blue={blue}
      data-path={entranceFor(fighter.id)}
      data-pose={mode}
      data-small={small}
    >
      <div className="stage-aura" />
      <div className="floor-shadow" />
      <div className="camera-track">
        <div className="pose-depth">
          {performanceEnabled ? (
            <AppealArt
              fighter={fighter}
              mode={mode}
              delay={delay + (mode === 'arrival' ? 135 : 30)}
              speed={tempo}
            />
          ) : (
            <FighterArt fighter={fighter} />
          )}
        </div>
      </div>
      {mode === 'arrival' && (
        <>
          <i className="floor-cut" />
          {!small && <FloorSparks blue={blue} boost={perfect} delay={delay} />}
        </>
      )}
    </div>
  );
}
