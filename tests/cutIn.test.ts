import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import {
  roles,
  plates,
  cutFrame,
  cutEnd,
  cutCue,
  nameIn,
  type PaintedFighter,
} from '../src/services/cutIn';
import { sequence, holdMs } from '../src/services/spin';
import { soundFor } from '../src/services/casting';
import { assets } from '../src/data/assets';
import { existsSync } from 'node:fs';

describe.each(Object.keys(roles) as PaintedFighter[])('illustrated reveal %s', (id) => {
  it('uses each of the nine cels exactly once and resolves into a separate poster', () => {
    const drawings = new Set<number>();
    for (let t = 0; t <= cutEnd; t++) drawings.add(cutFrame(id, t).drawing);
    expect([...drawings].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(cutFrame(id, 0).drawing).toBe(0);
    expect(cutFrame(id, cutCue).impact).toBe(0);
    expect(cutFrame(id, nameIn).ink).toBe(0);
    expect(cutFrame(id, 360).drawing).toBe(9);
    expect(cutFrame(id, cutEnd)).toMatchObject({ drawing: 9, ink: 1, settle: 1, flare: 0 });
    expect(cutFrame(id, 5000)).toEqual(cutFrame(id, cutEnd));
  });
  it('can decode all three local layers with a 3 by 3 sheet and transparent lettering', async () => {
    const paths = plates(id);
    const [art, frames, mark] = await Promise.all(
      [paths.art, paths.action, paths.lettering].map((path) =>
        sharp('public' + path)
          .stats()
          .then(() => sharp('public' + path).metadata()),
      ),
    );
    expect(art.width).toBeGreaterThanOrEqual(1800);
    expect(art.height).toBeGreaterThanOrEqual(850);
    expect(frames.width / 3).toBe(1024);
    expect(frames.height % 3).toBe(0);
    expect(frames.height / 3).toBeGreaterThanOrEqual(500);
    expect(mark.hasAlpha).toBe(true);
    const cue = soundFor(id);
    expect(existsSync('public' + assets.sounds[cue === 'drive' ? 'reveal' : cue])).toBe(true);
  });
});

it('finishes all illustrated frames at each speed without a second tap', () => {
  for (const speed of [190, 410, 720]) {
    const { contact, iris, display, tempo, scan } = sequence(speed);
    expect(contact).toBeLessThan(iris);
    expect((display - contact) * tempo).toBeGreaterThanOrEqual(cutEnd);
    expect(scan + holdMs).toBeLessThan(300);
  }
  expect(sequence(410)).toMatchObject({ scan: 160, iris: 520, contact: 410, display: 1650 });
});
