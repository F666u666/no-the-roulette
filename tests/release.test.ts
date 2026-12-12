import { expect, it } from 'vitest';
import { defaultData } from '../src/data/defaults';
import { appendRound } from '../src/services/session';
import { parseBackup, backupText } from '../src/services/backup';
import { summarize } from '../src/services/stats';
import { createDrawRecords } from '../src/services/drawHistory';
import { drawOne } from '../src/services/lottery';
import type { MatchOutcome } from '../src/models/types';
const initial = defaultData();
const [a, b] = initial.players;
const boundary = Date.parse('2026-12-12T18:00:00+09:00');
const entry = (at: number, outcome: MatchOutcome, fighter = '01') => ({
  ...createDrawRecords([a], { [a.id]: fighter }, true, 'reroll', at)[0],
  outcome,
});
const sample = [
  entry(boundary - 30 * 86400000, 'loss'),
  entry(boundary - 7 * 86400000, 'win'),
  entry(boundary - 1, 'win'),
  entry(boundary, 'win'),
  entry(boundary + 100, null, '02'),
  entry(boundary + 200, 'loss', '03'),
];
it('keeps a held player unchanged even if an active player rolls the same fighter', () => {
  const base = appendRound(initial, [a, b], { [a.id]: '01', [b.id]: '02' }, 'draw', boundary).next;
  const [held, active] = base.players;
  const id = drawOne({ ...active, candidates: ['01', '02'] }, true);
  expect(id).toBe(held.lastFighter);
  const { next, ids } = appendRound(base, [active], { [active.id]: id! }, 'reroll', boundary + 1);
  expect(next.players[0]).toBe(held);
  expect(Object.keys(ids)).toEqual([b.id]);
  expect(next.drawHistory).toHaveLength(3);
  expect(next.drawHistory[2].previousFighter).toBe('02');
});
it('tracks unused rolls only in the raw frequencies', () => {
  const stats = summarize(sample, a, '2026-12-12', '対戦日');
  expect(stats.entries).toHaveLength(3);
  expect(stats.total).toMatchObject({ draws: 2, recorded: 2, points: 0 });
  expect(stats.rows.find((row) => row.fighter.id === '02')).toMatchObject({
    draws: 0,
    raw: 1,
    gap: 1,
  });
  expect(stats.progression).toEqual([0, 1, 0]);
  expect(stats.rate).toBe(50);
  expect(stats.streak).toBe(0);
  expect(stats.best).toBe(1);
});
it('limits periods to inclusive game days at 18:00 Japan time', () => {
  const stats = (p: Parameters<typeof summarize>[3]) => summarize(sample, a, '2026-12-12', p);
  expect(stats('7日間').total.recorded).toBe(3);
  expect(stats('30日間').total.recorded).toBe(4);
  expect(stats('累計').total.recorded).toBe(5);
  expect(stats('累計').best).toBe(3);
  expect(stats('累計').peak).toBe(2);
  expect(stats('累計').leaders[0].fighter.id).toBe('01');
  expect(summarize(sample, b, '2026-12-12', '累計').entries).toEqual([]);
});
it('preserves selections, bonuses and history through backup', () => {
  const data = { ...initial, selected: [a.id], drawHistory: sample };
  expect(parseBackup(backupText(data))).toEqual(data);
});
it('rejects unrelated, malformed, duplicate or orphaned records', () => {
  for (const content of [
    'oops',
    '{}',
    backupText({ ...initial, drawHistory: [sample[0], sample[0]] }),
    backupText({ ...initial, players: [b], drawHistory: sample }),
    backupText({ ...initial, players: [{ ...a, candidates: ['01', '01'] }] }),
  ]) {
    expect(() => parseBackup(content)).toThrow();
  }
});
