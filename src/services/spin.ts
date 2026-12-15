import { cubicBezier } from 'motion';

// Only stages pictures. lottery.ts has already chosen the fighter and appending
// the round has committed it. Neither the clock nor the order below is a draw.
export type Entry = {
  playerId: string;
  playerName: string;
  seat: number;
  candidates: string[];
  winner: string;
  reel?: Reel;
};
export type Reel = { slots: string[]; target: number };
export const rollCurve = cubicBezier(0.16, 0.7, 0.24, 1);
export const holdMs = 80;
export const tapCycle = 1800;
export const targetWidth = 0.2;

export function reelFor(entry: Entry, duration: number, rng = Math.random): Reel {
  if (entry.reel) return entry.reel;
  const deck = [...new Set(entry.candidates)].filter((id) => id !== entry.winner);
  // Seven legible faces fit one phone. All possible winners still take part
  // in the actual draw. Vary the end position so the waiting strip gives no hint.
  const other = Math.min(deck.length, duration < 240 ? 4 : 6);
  for (let i = 0; i < other; i++) {
    const j = i + Math.floor(rng() * (deck.length - i));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const slots = deck.slice(0, other);
  const target = Math.floor(rng() * (other + 1));
  slots.splice(target, 0, entry.winner);
  return { slots, target };
}

export const markerAt = (elapsed: number) =>
  1 - Math.abs((2 * (Math.max(0, elapsed) % tapCycle)) / tapCycle - 1);
export const perfectAt = (elapsed: number) =>
  Math.abs(markerAt(elapsed) - 0.5) <= targetWidth / 2 + 1e-9;

export function frameAt(reel: Reel, elapsed: number, duration: number, tap = 0) {
  const dt = elapsed - tap;
  const waiting = dt < 0;
  const length = reel.slots.length;
  const locked = !waiting && elapsed >= tap + duration;
  const ratio = duration <= 0 ? 1 : Math.max(0, Math.min(1, dt / duration));
  const step = locked
    ? length - 1
    : Math.max(0, Math.min(length - 2, Math.floor(rollCurve(ratio) * (length - 1))));
  const focus = waiting ? -1 : (reel.target + 1 + step) % length;
  return { focus, locked, remaining: Math.max(0, tap + duration - elapsed), waiting };
}

export function stopDelay(i: number, count: number, duration: number) {
  return count <= 1 ? 0 : Math.min(i * 22, (i * 80) / (count - 1)) * Math.min(1, duration / 320);
}
export function displayMs(duration: number) {
  return duration < 240 ? 820 : duration > 500 ? 2180 : 1450;
}
