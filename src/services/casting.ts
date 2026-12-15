import { fighterById, fighters } from '../data/lineup';
import { previousSlot, tickets } from '../data/slots';
import type { Player } from '../models/types';

export function eligibleIds(player: Player, exclude: boolean) {
  const ids = new Set(tickets(player.candidates, exclude ? player.lastFighter : null));
  return fighters.filter((f) => ids.has(f.id)).map((f) => f.id);
}

// Keep the whole registration visible. Only candidates can be drawn or highlighted.
export function candidateRoster(player: Player, exclude: boolean) {
  const registered = eligibleIds(player, false);
  const previous = exclude ? previousSlot(player.lastFighter) : null;
  const candidates = previous ? registered.filter((id) => id !== previous) : registered;
  return { registered, candidates };
}

const everyId = fighters.map((f) => f.id);
const headliners = ['60', '63'] as const;
type Choices = Readonly<Record<string, string>>;

// The two stage positions show previews only. They never supply a value to drawAll.
export function cast(players: Player[], focus: string, choices: Choices, exclude: boolean) {
  const i = Math.max(
    0,
    players.findIndex((p) => p.id === focus),
  );
  const start = i - (i % 2);
  const pair = players.slice(start, start + 2);
  const { registered, candidates: pool } = players.length
    ? candidateRoster(players[i], exclude)
    : { registered: everyId, candidates: everyId };
  const solo = pair.length === 1;
  const view = (side: number, omit?: string) => {
    const player = pair[side] ?? pair[0];
    const id = (player?.id ?? 'exhibit') + ':' + side;
    const available = player ? eligibleIds(player, exclude) : everyId;
    const priority = [choices[id], headliners[side], side === 0 ? '01' : '03', ...available];
    const winner = priority.find((c) => c && available.includes(c) && c !== omit);
    return {
      id,
      player,
      fighter: winner ? fighterById[winner] : null,
      seat: start + side + 1,
      side,
      count: available.length,
      selected: pair.length === 2 ? i === start + side : side === 0,
    };
  };
  // Prefer two different previews when possible, respecting the side being
  // inspected. Never remove a fighter from either player's actual pool.
  const rightChoice = pair.length === 2 && choices[pair[1].id + ':1'];
  const first = rightChoice && (i % 2 || !choices[pair[0].id + ':0']) ? 1 : 0;
  let active = view(first);
  let other = view(1 - first, active.fighter?.id);
  if (!solo && !other.fighter && other.count) {
    other = view(1 - first);
    const alternate = view(first, other.fighter?.id);
    if (alternate.fighter && !choices[active.id]) active = alternate;
  }
  const [left, right] = first === 1 ? [other, active] : [active, other];
  return {
    views: [left, right],
    spotlight: i % 2 ? right : left,
    focus: i,
    registered,
    pool,
    solo,
    exhibit: !players.length,
  };
}

export const entrances = ['drive', 'rush', 'drop', 'rise'] as const;
export type Entrance = (typeof entrances)[number];
// Treatment applies to the stage camera, light trail and landing impulse.
const drop = new Set('02 14 23 32 35 39 42 58 65 66 66e 67 69 70 74 77 81'.split(' '));
const rush = new Set(
  '03 07 08 11 16 19 20 21 21e 22 25 25e 27 29 36 38 41 43 44 49 50 52 61 63 64 71 80'.split(' '),
);
const rise = new Set(
  '04e 05 06 10 12 13 13e 15 17 24 26 28 28e 37 40 48 54 55 56 62 72 78 82'.split(' '),
);
export function soundFor(id: string): Entrance | 'focus' | 'prism' {
  return id === '60' ? 'focus' : id === '63' ? 'prism' : id === '61' ? 'rush' : entranceFor(id);
}

export function entranceFor(id: string): Entrance {
  return drop.has(id) ? 'drop' : rush.has(id) ? 'rush' : rise.has(id) ? 'rise' : 'drive';
}
