import { describe, expect, it } from 'vitest';
import { rosterLayout } from '../src/services/rosterLayout';
describe('Fighter roster in the available stage area', () => {
  it.each([
    [584, 277],
    [509, 249],
    [508, 196],
    [366, 208],
    [992, 590],
    [780, 626],
  ])('keeps 84 faces within %ix%i', (width, height) => {
    const { cols, rows, size } = rosterLayout(width, height, 84);
    expect(cols * rows).toBeGreaterThanOrEqual(84);
    expect(size * cols + (cols - 1) * 3).toBeLessThanOrEqual(width + 0.01);
    expect(size * rows + (rows - 1) * 3).toBeLessThanOrEqual(height + 0.01);
    for (let x = 1; x <= 84; x++) {
      const y = Math.ceil(84 / x);
      expect(size).toBeGreaterThanOrEqual(
        Math.min((width - 3 * (x - 1)) / x, (height - 3 * (y - 1)) / y),
      );
    }
  });
  it('defaults to the larger scrollable view on a small device', () => {
    expect(rosterLayout(368, 205, 84).fit).toBe(false);
    expect(rosterLayout(527, 251, 84).fit).toBe(true);
    expect(rosterLayout(0, 0, 84).fit).toBe(false);
  });
});
