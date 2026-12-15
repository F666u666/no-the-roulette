import { describe, it, expect } from 'vitest';
import { defaultData } from '../src/data/defaults';
import { fighters } from '../src/data/lineup';
import { drawAll } from '../src/services/lottery';
import { speeds } from '../src/services/session';
import {
  reelFor,
  sequence,
  frameAt,
  stopDelay,
  holdMs,
  displayMs,
  type Entry,
} from '../src/services/spin';

const choiceIds = fighters.map((f) => f.id);
function sample(count: number, index: number): Entry {
  return {
    playerId: 'sample',
    playerName: 'ジェン',
    seat: 2,
    winner: choiceIds[index],
    candidates: choiceIds.slice(0, count),
  };
}

describe('portrait scan and entrance', () => {
  it('shows only candidates and locks the actual winner at every speed, offset and roster size', () => {
    for (const n of [1, 2, 3, 4, 7, 9, 10, 11, 40, 84]) {
      for (let i = 0; i < n; i++)
        for (const duration of Object.values(speeds)) {
          const entry = sample(n, i);
          const reel = reelFor(entry, duration);
          expect(reel.slots).toHaveLength(Math.min(n, duration < 240 ? 5 : 7));
          expect(new Set(reel.slots).size).toBe(reel.slots.length);
          expect(reel.slots.every((id) => entry.candidates.includes(id))).toBe(true);
          for (const offset of [
            undefined,
            0,
            15,
            360,
            450,
            540,
            820,
            1623.8,
            3814,
            120000,
            1800000,
          ]) {
            const end = duration + (offset ?? 0);
            const frame = frameAt(reel, end, duration, offset);
            if (
              !frame.locked ||
              reel.slots[frame.focus] !== entry.winner ||
              frame.focus !== reel.target
            )
              throw Error('Wrong fighter ' + JSON.stringify({ n, i, duration, offset, frame }));
          }
        }
    }
  });
  it('rotates focus without stopping early or making another draw during a replay', () => {
    for (const n of [1, 2, 8, 10, 84]) {
      const entry = sample(n, n - 1);
      const reel = reelFor(entry, 320);
      const replay = reelFor({ ...entry, reel }, 170, () => {
        throw Error('Regenerated the scan');
      });
      expect(replay).toBe(reel);
      for (const offset of [0, 122, 283.3, 11009]) {
        const steps = new Set<number>();
        for (let i = 0; i < 320; i++) {
          const frame = frameAt(reel, offset + i, 320, offset);
          if (frame.locked || frame.focus < 0 || frame.focus >= reel.slots.length)
            throw Error('Bad focus');
          steps.add(frame.focus);
        }
        if (n > 1) expect(steps.has(reel.target)).toBe(false);
        expect(frameAt(reel, offset + 320, 320, offset).locked).toBe(true);
      }
    }
  });
  it('keeps the reveal longer than the scan at every animated speed', () => {
    expect(sequence(speeds.標準).scan + holdMs).toBe(196);
    for (const ms of Object.values(speeds).filter(Boolean)) {
      expect(displayMs(ms)).toBeGreaterThan(ms);
      expect(stopDelay(9, 10, ms)).toBeLessThanOrEqual(80);
    }
  });
  it('the face glint is longer than the old 286 ms and the live cut has time to settle', () => {
    expect(sequence(speeds.標準)).toMatchObject({ scan: 160, iris: 520, contact: 410 });
    for (const speed of Object.values(speeds).filter(Boolean)) {
      const s = sequence(speed);
      expect(s.scan).toBeLessThan(s.iris);
      expect(s.contact).toBeLessThan(s.iris);
      expect(s.contact + 1180 / s.tempo).toBeLessThanOrEqual(s.display);
    }
  });
  it('stops joined seats in order without changing assignments or the previous-character exclusion', () => {
    const { players } = defaultData();
    const group = players.map((p, i) => ({ ...p, lastFighter: choiceIds[i] }));
    const picks = drawAll(group, true)!;
    expect(new Set(Object.values(picks)).size).toBe(10);
    for (const [index, p] of group.entries()) {
      const entry = {
        playerId: p.id,
        playerName: p.name,
        seat: index + 1,
        winner: picks[p.id],
        candidates: p.candidates.filter((id) => id !== p.lastFighter),
      };
      const before = JSON.stringify(entry);
      const stop = 320 + stopDelay(index, group.length, 320);
      if (index > 0) expect(stop).toBeGreaterThan(320 + stopDelay(index - 1, group.length, 320));
      const reel = reelFor(entry, stop);
      expect(reel.slots).not.toContain(p.lastFighter);
      expect(frameAt(reel, stop - 1, stop).locked).toBe(false);
      expect(frameAt(reel, stop, stop).locked).toBe(true);
      expect(JSON.stringify(entry)).toBe(before);
    }
  });
});
