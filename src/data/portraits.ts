import type { Player } from '../models/types';
import { fighterById } from './fighters';
export const featured = ['01', '03', '06', '08', '61', '71', '04', '60', '63', '82'];
export function portraitFor(player: Player, index: number) {
  const hero = featured[index % featured.length];
  return fighterById[
    (player.lastFighter && player.candidates.includes(player.lastFighter)
      ? player.lastFighter
      : null) || (player.candidates.includes(hero) ? hero : player.candidates[0])
  ];
}
