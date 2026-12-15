import { cubicBezier } from 'motion';

// Only stages pictures. lottery.ts has already chosen the fighter and appending
// the round has committed it. Neither the clock nor the order below is a draw.
export type Entry = {
  playerId: string;
  playerName: string;
  seat: number;
  candidates: string[];
  registered?: string[];
  winner: string;
  reel?: Reel;
};
export type Reel = { slots: string[]; target: number };
export const rollCurve = cubicBezier(0.16, 0.7, 0.24, 1);
export const holdMs = 36;

// The candidate rail is a brief cue. The time is spent on the face and the
// actual result, and a saved speed never requires a second input.
export function sequence(duration: number) {
  const tempo = duration < 240 ? 1.82 : duration > 500 ? 0.75 : 1;
  return {
    tempo,
    scan: duration < 240 ? 95 : duration > 500 ? 255 : 160,
    iris: 520 / tempo,
    contact: 410 / tempo,
    display: duration < 240 ? 915 : duration > 500 ? 2290 : 1650,
  };
}

export function reelFor(entry: Entry, rng = Math.random): Reel {
  if (entry.reel) return entry.reel;
  // Speed controls timing only. Shuffle the path of the light, never the
  // roster on screen. Every eligible face has one stop on this path.
  const slots = [...new Set(entry.candidates)];
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return { slots, target: slots.indexOf(entry.winner) };
}

export function frameAt(reel: Reel, elapsed: number, duration: number, offset = 0) {
  const dt = elapsed - offset;
  const waiting = dt < 0;
  const length = reel.slots.length;
  const locked = !waiting && elapsed >= offset + duration;
  const ratio = duration <= 0 ? 1 : Math.max(0, Math.min(1, dt / duration));
  const step = locked
    ? length - 1
    : Math.max(0, Math.min(length - 2, Math.floor(rollCurve(ratio) * (length - 1))));
  const focus = waiting ? -1 : (reel.target + 1 + step) % length;
  return { focus, locked, remaining: Math.max(0, offset + duration - elapsed), waiting };
}

export function stopDelay(i: number, count: number, duration: number) {
  return count <= 1 ? 0 : Math.min(i * 22, (i * 80) / (count - 1)) * Math.min(1, duration / 320);
}
export function displayMs(duration: number) {
  return sequence(duration).display;
}
