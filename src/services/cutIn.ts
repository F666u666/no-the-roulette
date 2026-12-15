import { cubicBezier } from 'motion';

export const roles = {
  '60': {
    file: 'ryu',
    focusX: 0.618,
    focusY: 0.31,
    startX: 0.577,
    anchor: 0.65,
    tone: 'ember',
    beats: 9,
  },
  '63': {
    file: 'bayonetta',
    focusX: 0.702,
    focusY: 0.323,
    startX: 0.711,
    anchor: 0.721,
    tone: 'wings',
    beats: 9,
  },
  '61': {
    file: 'cloud',
    focusX: 0.701,
    focusY: 0.297,
    startX: 0.652,
    anchor: 0.708,
    tone: 'mist',
    beats: 9,
  },
} as const;
export type PaintedFighter = keyof typeof roles;
export const isPainted = (id: string): id is PaintedFighter => Object.hasOwn(roles, id);
export const cutCue = 240;
export const cutEnd = 1180;
export const nameIn = 300;

export function plates(id: PaintedFighter) {
  const base = '/assets/arena/appeals/' + roles[id].file;
  return {
    art: base + '.webp',
    action: base + '-action.webp',
    lettering: base + '-lettering.webp',
  };
}
export type Plates = Record<keyof ReturnType<typeof plates>, HTMLImageElement>;

// A timed sequence of distinct drawings. At no point do we interpolate pixels,
// warp anatomy or mirror text. All layers derive their time from one playhead.
const unit = (v: number) => Math.min(1, Math.max(0, v));
const snap = cubicBezier(0.16, 1, 0.3, 1);
const action = cubicBezier(0.22, 0.9, 0.28, 1);
const ryu = [0, 1, 2, 4, 3, 5, 6, 7, 8];
const paintingOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const timing = [0, 55, 94, 131, 170, 205, 240, 273, 310, 360];
export function cutFrame(id: PaintedFighter, ms: number) {
  const time = Math.max(ms, 0);
  let index = 0;
  while (index < 9 && time >= timing[index + 1]) index++;
  const cue = unit((time - cutCue) / 120);
  const resolve = unit((time - 360) / 820);
  const name = unit((time - nameIn) / 340);
  return {
    drawing: index === 9 ? 9 : (id === '60' ? ryu : paintingOrder)[index],
    wind: action(unit(time / cutCue)),
    impact: snap(cue),
    settle: action(resolve),
    ink: action(name),
    flare: 4 * cue * (1 - cue),
  };
}
const samples = Array.from({ length: 84 }, (_, k) => ({
  vx: (k % 2 ? -1 : 1) * (0.26 + ((k * 17) % 41) * 0.025),
  vy: -((k * 71) % 53) * 0.023 + 0.14,
  s: 1.3 + ((k * 3) % 11) * 0.24,
  age: ((k * 29) % 67) * 0.0021,
  z: ((k * 13) % 27) / 27,
  x: ((k * 57) % 71) / 71,
  y: ((k * 67) % 73) / 73,
}));
type Context = CanvasRenderingContext2D;
function spark(g: Context, x: number, y: number, r: number, cold: boolean) {
  g.save();
  g.translate(x, y);
  const corona = g.createRadialGradient(0, 0, 0, 0, 0, r);
  corona.addColorStop(0, '#ffffffed');
  corona.addColorStop(0.14, cold ? '#b6faff8a' : '#ffcf85b0');
  corona.addColorStop(1, cold ? '#0055ff00' : '#ff5b0500');
  g.fillStyle = corona;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.fillStyle = cold ? '#dcfbff' : '#fff7d1';
  g.rotate(-0.22);
  g.beginPath();
  g.moveTo(0, -r * 0.6);
  g.lineTo(r * 0.034, -r * 0.04);
  g.lineTo(r, 0);
  g.lineTo(r * 0.04, r * 0.037);
  g.lineTo(0, r * 0.6);
  g.lineTo(-r * 0.04, r * 0.037);
  g.lineTo(-r, 0);
  g.lineTo(-r * 0.04, -r * 0.037);
  g.fill();
  g.restore();
}
// Two projected wings rotate independently about a spine. Flight follows a
// curved path. Larger insects pass the camera sooner and pitch into the turn.
function butterfly(g: Context, x: number, y: number, scale: number, phase: number) {
  g.save();
  g.translate(x, y);
  g.rotate(0.45 + 0.4 * Math.sin(phase * 0.17));
  g.scale(scale, scale);
  const flap = 0.13 + 0.87 * Math.abs(Math.cos(phase));
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side * flap, 1);
    g.rotate(0.13 * Math.cos(phase + side * 0.3));
    const shade = g.createLinearGradient(0, 0, 30, -20);
    shade.addColorStop(0, '#111329');
    shade.addColorStop(0.3, '#1335dc');
    shade.addColorStop(0.62, '#49bfff');
    shade.addColorStop(0.83, '#2c69f5');
    shade.addColorStop(1, '#142553');
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(0, 1);
    g.bezierCurveTo(8, -15, 25, -22, 33, -24);
    g.bezierCurveTo(30, -7, 23, 0, 14, 0.5);
    g.bezierCurveTo(30, 5, 10, 24, 6, 17);
    g.quadraticCurveTo(2, 12, 0, 1);
    g.fill();
    g.lineWidth = 0.7;
    g.strokeStyle = '#c9e6ffb0';
    g.stroke();
    g.beginPath();
    g.moveTo(0, 1);
    g.lineTo(28, -18);
    g.moveTo(0, 1);
    g.lineTo(21, -7);
    g.moveTo(0, 1);
    g.lineTo(16, 8);
    g.strokeStyle = '#08184f';
    g.stroke();
    g.restore();
  }
  g.beginPath();
  g.moveTo(0, 10);
  g.lineTo(0, -9);
  g.lineWidth = 1.7;
  g.strokeStyle = '#0a0b22';
  g.stroke();
  g.restore();
}
function atmosphere(
  g: Context,
  cold: boolean,
  ms: number,
  w: number,
  h: number,
  id: PaintedFighter,
) {
  const mist = roles[id].tone === 'mist';
  const t = ms * 0.001;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  for (const p of samples) {
    if (cold && p.z > 0.64) continue;
    const elapsed = t - 0.24 - p.age;
    const pulse = elapsed > 0 && elapsed < 0.89;
    const emit = p.z > 0.39 && pulse;
    if (!emit && p.z > 0.39) continue;
    const age = Math.max(0, elapsed);
    const x = emit
      ? w * ((cold ? 0.72 : 0.56) + 0.081 * p.x + p.vx * age * 0.72)
      : w * ((p.x + 1 + Math.sin(t * 1.5 + p.y * 14) * 0.015) % 1);
    const y = emit
      ? h * ((cold ? 0.47 : 0.64) + 0.04 * p.y + p.vy * age + 0.45 * age * age)
      : h * ((p.y + 1 - t * (0.04 + p.z * 0.12)) % 1);
    if (x < 0 || y < 0 || x > w || y > h || (x > w * 0.55 && x < w * 0.78 && y < h * 0.5)) continue;
    const fade = emit
      ? unit(age / 0.036) * unit((0.86 - age) / 0.48)
      : 0.54 + 0.27 * Math.sin(t * 5 + 20 * p.x);
    const size = Math.max(0.66, h / 760);
    g.globalAlpha = fade * (p.z * 0.46 + 0.51);
    g.strokeStyle = mist
      ? p.z > 0.33
        ? '#55ffec'
        : '#35b0ca'
      : cold
        ? p.z > 0.3
          ? '#8ddeff'
          : '#447af6'
        : p.z > 0.5
          ? '#ff8650'
          : '#ffcb74';
    g.lineWidth = p.s * size * (emit ? 0.64 : 0.48);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(
      x - (emit ? p.vx * size * 13 : 1),
      y - (emit ? (p.vy + 0.9 * age) * size * 14 : -p.s * size),
    );
    g.stroke();
  }
  g.restore();
  if (roles[id].tone === 'wings' && t > 0.24) {
    g.save();
    const fly = unit((t - 0.24) / 1.44);
    g.globalAlpha = unit(fly * 5) * unit(3.8 - 4 * fly) * 0.9;
    if (g.globalAlpha > 0.01) {
      butterfly(
        g,
        w * (1.08 - 0.28 * fly + 0.054 * Math.cos(fly * 10)),
        h * (0.82 - 0.91 * fly),
        (h / 720) * (1.8 - fly),
        t * 18,
      );
      butterfly(
        g,
        w * (0.37 + 0.06 * Math.sin(fly * 5)),
        h * (0.98 - 0.97 * fly),
        (h / 750) * (1.23 - fly * 0.56),
        t * 21 + 1,
      );
    }
    g.restore();
  }
}

export type Format = 'story' | 'panel' | 'portrait';
export function paintCut(
  g: Context,
  images: Plates,
  id: PaintedFighter,
  ms: number,
  w: number,
  h: number,
  format: Format,
) {
  if (w <= 0 || h <= 0) return;
  const a = cutFrame(id, ms);
  const role = roles[id];
  const cold = role.tone !== 'ember';
  const story = format === 'story';
  const key = a.drawing === 9;
  const source = key ? images.art : images.action;
  const part = key ? 1 : 3;
  const sw = source.width / part,
    sh = source.height / part;
  const sx = key ? 0 : (a.drawing % 3) * sw,
    sy = key ? 0 : Math.floor(a.drawing / 3) * sh;
  const aspect = w / h;
  const wide = story && aspect >= 1.55;
  const zoom = key
    ? 1.063 - 0.063 * a.settle + 0.008 * Math.sin((ms - 360) * 0.002)
    : 1.2 - 0.14 * a.wind + (cold ? 0.23 : 0.13) * a.impact;
  // For a close portrait use an eye anchor. On a wider screen leave the
  // original dark floor to the left, so that text never covers the eyes.
  const focusX = key ? role.focusX : role.startX;
  const focusY = key ? role.focusY : 0.347;
  const worldH = wide ? Math.max(h, w / 3.04) : Math.max(h, (w * sh) / sw);
  const size = Math.max(worldH / sh, wide ? w / sw : 0) * zoom;
  const rw = sw * size,
    rh = sh * size;
  const anchor = wide ? role.anchor : cold ? 0.5 : 0.49;
  const x = Math.min(0, Math.max(w - rw, w * anchor - rw * focusX));
  const y = Math.min(
    0,
    Math.max(h - rh, h * (wide ? 0.346 : format === 'portrait' ? 0.401 : 0.355) - rh * focusY),
  );
  g.save();
  g.fillStyle = cold ? '#070a15' : '#100807';
  g.fillRect(0, 0, w, h);
  g.drawImage(source, sx + 1, sy + 1, sw - 2, sh - 2, x, y, rw, rh);
  if (!key) {
    g.fillStyle = cold ? '#020516' : '#150300';
    g.globalAlpha = 0.42 * (1 - a.wind) + 0.07;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
  if (a.flare > 0) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const mid = w * (0.04 + 1.08 * a.impact);
    const stroke = g.createLinearGradient(mid - h * 0.56, 0, mid + h * 0.36, 0);
    stroke.addColorStop(0, '#00000000');
    stroke.addColorStop(0.56, cold ? '#4677ff60' : '#ed4f295c');
    stroke.addColorStop(0.63, cold ? '#8ac2ffae' : '#ffbc85bb');
    stroke.addColorStop(0.65, '#ffffff9a');
    stroke.addColorStop(0.67, '#130c1b19');
    stroke.addColorStop(1, '#00000000');
    g.globalAlpha = a.flare * 0.72;
    g.transform(1, 0, -0.36, 1, 0, 0);
    g.fillStyle = stroke;
    g.fillRect(0, 0, w + h * 0.36, h);
    g.restore();
  }
  if (key && ms < 900) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const f = unit((ms - 368) / (cold ? 442 : 291));
    g.globalAlpha = Math.sin(f * Math.PI) * 0.95;
    if (g.globalAlpha > 0.01) {
      if (role.tone === 'mist') {
        spark(g, x + rw * (0.842 + 0.082 * f), y + rh * (0.49 - 0.1 * f), rh * 0.061, true);
      } else if (cold) {
        spark(g, x + rw * (0.641 + 0.128 * f), y + rh * (0.26 + 0.105 * f), rh * 0.075, true);
      } else {
        spark(g, x + rw * (0.687 + 0.126 * f), y + rh * (0.595 - 0.036 * f), rh * 0.107, false);
      }
    }
    g.restore();
  }
  atmosphere(g, cold, ms, w, h, id);
  if (wide && a.ink > 0) {
    const mark = images.lettering;
    const tw = Math.min(w * (cold ? 0.402 : 0.348), h * (cold ? 1.32 : 0.98));
    const th = (tw * mark.height) / mark.width;
    const left = Math.max(w * 0.041, (w * 0.493 - tw) * 0.5);
    const top = h * (cold ? 0.487 : 0.475) - th * 0.5;
    g.save();
    g.beginPath();
    g.moveTo(left - 2, top - 2);
    g.lineTo(left + tw * (1.12 * a.ink + 0.04), top - 2);
    g.lineTo(left + tw * (1.12 * a.ink - 0.1), top + th + 2);
    g.lineTo(left - 2, top + th + 2);
    g.closePath();
    g.clip();
    g.globalAlpha = Math.min(1, a.ink * 1.6);
    g.drawImage(mark, left - (1 - a.ink) * w * 0.047, top, tw, th);
    g.restore();
  }
  g.restore();
}
