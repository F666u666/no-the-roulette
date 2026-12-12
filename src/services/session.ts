import type { AppData, Player, Results } from '../models/types';
import { createDrawRecords } from './drawHistory';

export const speeds = { なし: 0, 高速: 620, 標準: 1520, じっくり: 1950 };
export type Speed = keyof typeof speeds;
export function preference(key: string) {
  try {
    return localStorage.getItem('roulette.ui.' + key);
  } catch {
    return null;
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem('roulette.ui.' + key, value);
  } catch {
    /* Display choices can be temporary. */
  }
}
export function getSpeed(): Speed {
  const s = preference('speed');
  return s && Object.hasOwn(speeds, s) ? (s as Speed) : '標準';
}

export function appendRound(
  data: AppData,
  active: Player[],
  picks: Results,
  kind: 'draw' | 'reroll',
  at: number,
) {
  const records = createDrawRecords(active, picks, data.excludePrevious, kind, at);
  const ids = Object.fromEntries(records.map((r) => [r.playerId, r.id]));
  const next = {
    ...data,
    players: data.players.map((p) =>
      Object.hasOwn(ids, p.id) ? { ...p, lastFighter: picks[p.id] } : p,
    ),
    drawHistory: [...data.drawHistory, ...records],
  };
  return { next, ids };
}
