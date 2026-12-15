import { describe, expect, it } from 'vitest';
import { action, appealLength, buildSkin, canAppeal } from '../src/services/appeals';
import { fighters } from '../src/data/fighters';

describe('Appeal selection and Pikmin choreography', () => {
  it('does not substitute a character or match the wrong fighter', () => {
    expect(
      fighters
        .filter((f) => canAppeal(f.id))
        .map((f) => f.name)
        .sort(),
    ).toEqual(['ベヨネッタ', 'リュウ', 'ピクミン&オリマー', 'クラウド'].sort());
    expect(canAppeal('')).toBe(false);
  });
  it('winds up, locks the pose, and settles before the result opens', () => {
    expect(action(0)).toEqual({ load: 0, pose: 0, recoil: 0 });
    expect(action(220).load).toBeCloseTo(1, 4);
    expect(action(400).pose).toBeCloseTo(1, 4);
    expect(action(appealLength)).toEqual(action(0));
  });
  it('the Pikmin jump stays finite and deterministic at different frame rates', () => {
    const id = '40';
    const a = buildSkin(id);
    const b = buildSkin(id);
    for (let tick = 0; tick <= 65; tick++) {
      a.deform(tick * 6, 0);
    }
    const snap = a.deform(431, 0.36).slice();
    expect(snap).toEqual(b.deform(431, 0.36));
    const source = a.deform(0, 0.36);
    expect(snap.every(Number.isFinite)).toBe(true);
    expect(source.some((v, i) => Math.abs(snap[i] - v) > 14)).toBe(true);
    expect(a.deform(appealLength, 0.36)).toEqual(source);
    expect(a.indices.every((i) => i * 2 + 1 < source.length)).toBe(true);
    expect(a.uv.every((v) => v >= 0 && v <= 1)).toBe(true);
    // Stance, heels or soil stay put even as the upper body and hair move.
    for (let i = 0; i < a.uv.length; i += 2) {
      if (a.uv[i] > 0.4 && a.uv[i] < 0.6 && a.uv[i + 1] > 0.99) {
        expect(snap[i]).toBeCloseTo(source[i], 3);
        expect(snap[i + 1]).toBeCloseTo(source[i + 1], 3);
      }
    }
  });
});
