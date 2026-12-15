import { describe, expect, it } from 'vitest';
import { defaultData } from '../src/data/defaults';
import { fighters as original } from '../src/data/fighters';
import { fighters as active } from '../src/data/lineup';
import { partners, tickets, trainer, mii } from '../src/data/slots';
import { migrate } from '../src/services/storage';
import { fighterSearch } from '../src/services/fighterSearch';
import { parseBackup, backupText } from '../src/services/backup';
import { summarize } from '../src/services/stats';
import { recordsForDay, tally } from '../src/services/drawHistory';
import { readPlayerHash, importPlayer } from '../src/services/playerShare';
import { drawAll, drawOne } from '../src/services/lottery';
import { eligibleIds } from '../src/services/casting';
import { palettes, stageFor, stagePath } from '../src/services/backdrop';
import { existsSync } from 'node:fs';

const base = defaultData();
const old = original.map((f) => f.id);
const ids = active.map((f) => f.id);
const record = (fighterId: string, i: number) => ({
  id: 'r' + i,
  playerId: base.players[0].id,
  playerName: base.players[0].name,
  fighterId,
  at: Date.parse('2026-12-15T23:45:00+09:00') + i,
  candidates: old,
  excludePrevious: true,
  previousFighter: null,
  kind: 'draw' as const,
  outcome: i % 2 === 0 ? ('win' as const) : ('loss' as const),
});
const legacy = {
  ...base,
  players: [{ ...base.players[0], candidates: old, lastFighter: '35' }],
  drawHistory: [...partners, ...mii].map(record),
};
function oldLink(candidates: readonly string[]) {
  return (
    '#player=' +
    Buffer.from(
      JSON.stringify({ app: 'no-the-roulette', v: 1, name: 'あお', candidates }),
    ).toString('base64url')
  );
}

describe('84 active slots and v1 compatibility', () => {
  it('has 84 dense entries, one trainer, no Miis, and separate Pyra and Mythra', () => {
    expect(ids).toHaveLength(84);
    expect(tickets(old)).toEqual(ids);
    expect(new Set(ids).size).toBe(84);
    expect(active.every((f, i) => f.order === i)).toBe(true);
    expect(active.filter((f) => f.series === 'mii')).toHaveLength(0);
    expect(ids).toEqual(expect.arrayContaining(['33', '79', '80', '82']));
    expect(active.filter((f) => f.name === 'ポケモントレーナー').map((f) => f.id)).toEqual(['33']);
  });
  it.each([
    'ぜにがめ',
    'フシギソウ',
    'リザードン',
    'ぽけとれ',
    'Ivysaur',
    'Charizard',
    'Pokémon trainer',
  ])('searches %s as a single result', (query) => {
    expect(fighterSearch(query).map((f) => f.id)).toEqual([trainer]);
  });
  it('uses each possible ticket exactly once, including the trainer, for both draw paths', () => {
    const p = { ...base.players[0], candidates: old };
    const individual: string[] = [];
    const together: string[] = [];
    for (let word = 0; word < 84; word++) {
      const rng = () => word / 4294967296;
      individual.push(drawOne(p, false, rng)!);
      together.push(drawAll([p], false, rng)![p.id]);
    }
    expect(individual).toEqual(ids);
    expect(together).toEqual(ids);
  });
  it.each(partners)(
    'merges even a partial old pool and excludes previous %s as a whole',
    (lastFighter) => {
      const p = { ...base.players[0], candidates: [...partners, ...mii, '61'], lastFighter };
      expect(tickets([lastFighter])).toEqual([trainer]);
      expect(eligibleIds(p, true)).toEqual(['61']);
      expect(drawOne(p, true)).toBe('61');
      expect(drawAll([p], true)).toEqual({ [p.id]: '61' });
      expect(
        drawAll(
          [
            { ...p, candidates: ['34'] },
            { ...p, id: 'b', candidates: ['35'] },
          ],
          false,
        ),
      ).toBeNull();
    },
  );
  it('restores old pools without rewriting saved rounds, scores or original denominators', () => {
    const originalData = structuredClone(legacy);
    const read = migrate(legacy);
    expect(legacy).toEqual(originalData);
    expect(read.players[0]).toMatchObject({ candidates: ids, lastFighter: '33' });
    expect(read.drawHistory).toEqual(legacy.drawHistory);
    expect(parseBackup(backupText(legacy))).toEqual(read);
    expect(parseBackup(backupText(read))).toEqual(read);
    const day = '2026-12-15';
    const stats = summarize(read.drawHistory, read.players[0], day, '対戦日');
    expect(stats.total).toMatchObject({ recorded: 6, points: 0 });
    const row = stats.rows.find((r) => r.fighter.id === trainer)!;
    expect(row).toMatchObject({ raw: 3, wins: 2, losses: 1 });
    expect(stats.rows.filter((r) => r.fighter.series === 'mii')).toHaveLength(3);
    expect(tally(recordsForDay(read.drawHistory, read.players[0].id, day, '33'))).toMatchObject({
      draws: 3,
      points: 1,
    });
  });
  it('normalizes links before preview, then imports only one player', () => {
    const shared = readPlayerHash(oldLink(old))!;
    expect(shared.candidates).toEqual(ids);
    const received = importPlayer(base, shared, base.players[0].id);
    expect(received.data.players[0].candidates).toEqual(ids);
    expect(received.data.players[1]).toBe(base.players[1]);
    expect(received.data.drawHistory).toBe(base.drawHistory);
    expect(readPlayerHash(oldLink(['34', '51', '52', '61']))?.candidates).toEqual(['33', '61']);
  });
  it('an all-Mii pool can be corrected and never silently awards somebody else', () => {
    expect(fighterSearch('Mii')).toEqual([]);
    expect(() => readPlayerHash(oldLink(mii))).toThrow(/Mii/);
    const inactive = {
      ...legacy,
      players: [{ ...legacy.players[0], candidates: [...mii], lastFighter: '52' }],
    };
    const player = parseBackup(backupText(inactive)).players[0];
    expect(player.candidates).toEqual([]);
    expect(player.lastFighter).toBeNull();
    expect(drawOne(player, false)).toBeNull();
    expect(drawAll([player], true)).toBeNull();
  });
  it('assigns one stage per slot, with all backdrop files on disk', () => {
    const assignments = Object.values(palettes).flatMap((palette) => palette[2].split(' '));
    expect(assignments.toSorted()).toEqual(ids.toSorted());
    for (const id of ids) {
      expect(existsSync('public' + stagePath(id))).toBe(true);
      expect(palettes[stageFor(id)][2].split(' ')).toContain(id);
    }
  });
});
