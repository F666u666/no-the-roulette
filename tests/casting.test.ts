import { expect, test } from 'vitest';
import { fighters } from '../src/data/fighters';
import { framing } from '../src/data/framing';
import { defaultData } from '../src/data/defaults';
import { portraitFor } from '../src/data/portraits';
import { cast, eligibleIds, entranceFor, entrances } from '../src/services/casting';
import { drawOne } from '../src/services/lottery';

const [a, b, c] = defaultData().players;
test('no participants selected still opens the exhibition with its two previews', () => {
  const lobby = cast([], '', {}, true);
  expect(lobby.exhibit).toBe(true);
  expect(lobby.pool).toHaveLength(84);
  expect(lobby.views.map((v) => v.fighter?.id)).toEqual(['60', '63']);
});

test('all 89 supplied illustrations have plausible face anchors, silhouette data, and a shot', () => {
  expect(fighters).toHaveLength(89);
  expect(Object.keys(framing).sort()).toEqual(fighters.map((f) => f.id).sort());
  for (const f of fighters) {
    const frame = framing[f.id];
    expect(frame).toHaveLength(7);
    for (const n of frame) expect(Number.isFinite(n) && n > 0).toBe(true);
    expect(frame.slice(0, 6).every((n) => n <= 100)).toBe(true);
    expect(entrances).toContain(entranceFor(f.id));
  }
  expect(new Set(fighters.map((f) => entranceFor(f.id))).size).toBe(4);
});
test('the stage uses only each active pool, including player changes, exclusions and odd pairs', () => {
  const one = { ...a, candidates: ['03', '04', '01'], lastFighter: '04' };
  const two = { ...b, candidates: ['06', '05', '03'], lastFighter: '05' };
  const three = { ...c, candidates: ['60', '81', '70'], lastFighter: '81' };
  const party = [one, two, three];
  const first = cast(party, one.id, { [one.id + ':0']: '04' }, true);
  expect(first.pool).toEqual(['01', '03']);
  expect(first.views.map((v) => v.fighter?.id)).toEqual(['01', '03']);
  const second = cast(party, two.id, { [two.id + ':1']: '06' }, true);
  expect(second.spotlight.fighter?.id).toBe('06');
  expect(second.pool).toEqual(['03', '06']);
  const third = cast(party, three.id, {}, true);
  expect(third.spotlight.seat).toBe(3);
  expect(third.views.map((v) => v.fighter?.id).sort()).toEqual(['60', '70']);
  expect(eligibleIds(one, false)).toEqual(['01', '03', '04']);
  expect(portraitFor({ ...one, lastFighter: '81' }, 0).id).toBe('01');
});
test('identical pools produce two different previews where possible without changing the odds', () => {
  for (const size of [1, 2, 3, 10, 40, 84]) {
    const players = [a, b].map((p) => ({ ...p, candidates: p.candidates.slice(0, size) }));
    const left = cast(players, a.id, {}, true);
    const right = cast(players, b.id, {}, true);
    expect(left.views.map((v) => v.fighter?.id)).toEqual(right.views.map((v) => v.fighter?.id));
    expect(new Set(left.views.map((v) => v.fighter?.id)).size).toBe(Math.min(2, size));
    expect(left.pool).toHaveLength(size);
    expect(right.pool).toHaveLength(size);
    expect(drawOne(players[0], true, () => 0)).toBe('01');
    expect(drawOne(players[1], true, () => 0)).toBe('01');
  }
});
test('a single remaining choice has no fake opponent; empty pools never fall back to all 84', () => {
  const p = { ...a, candidates: ['61', '67'], lastFighter: '61' };
  expect(cast([p], p.id, {}, true).views.map((v) => v.fighter?.id)).toEqual(['67', undefined]);
  const empty = cast([{ ...p, candidates: ['61'] }], p.id, {}, true);
  expect(empty.pool).toEqual([]);
  expect(empty.views.every((v) => v.fighter === null)).toBe(true);
});
