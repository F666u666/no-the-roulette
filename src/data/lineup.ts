import { fighters as archive, fighterById as original } from './fighters';
import { trainer, aegis, isMii, slot } from './slots';
import type { Fighter } from '../models/types';

// Slot order is dense since the editor and gallery navigate by array index.
// Keep the complete source archive for old links, artwork and match history.
export const fighters: Fighter[] = archive
  .filter((f) => !isMii(f.id) && slot(f.id) === f.id)
  .map((f, order) =>
    f.id === trainer
      ? {
          ...f,
          order,
          name: 'ポケモントレーナー',
          english: 'Pokémon Trainer',
          number: '33–35',
        }
      : f.id === aegis
        ? { ...f, order, name: 'ホムラ／ヒカリ', english: 'Pyra / Mythra', number: '79–80' }
        : { ...f, order },
  );
export const fighterById: Record<string, Fighter> = {
  ...original,
  ...Object.fromEntries(fighters.map((f) => [f.id, f])),
};
export const ledger = [...fighters, ...archive.filter((f) => isMii(f.id))];
