// Backgrounds and stage effects are display data only. Fighter order, group
// size and result history cannot alter the scene assigned to an ID.
import { assetUrl } from '../data/assetUrl';

export const palettes = {
  ink: ['#ff7156', '#ffae6d', '01 14 25 32 49 58 60 60e 69 71 74 79 81'],
  wave: ['#75bfff', '#d6faff', '15 16 20 21 21e 25e 39 41 43 47 50 62 67 72 82'],
  grove: ['#a1e58a', '#d0ffad', '02 03 05 09 22 33 36 40 45 54 59 68 70 73 77'],
  storm: ['#ffce65', '#fff3ba', '08 10 11 13e 19 28 30 37 55 56 76 80'],
  eclipse: ['#bf96ff', '#e6d8ff', '04e 23 24 27 28e 44 48 63 65 66 66e 78'],
  bloom: ['#ff9bac', '#ffe4ee', '06 12 13 17 64 75'],
  neon: ['#62e1fc', '#b2faff', '04 07 18 26 29 31 38 42 46 57 61'],
} as const;
export type Backdrop = keyof typeof palettes;
const stages: Record<string, Backdrop> = Object.create(null);
for (const name of Object.keys(palettes) as Backdrop[]) {
  for (const id of palettes[name][2].split(' ')) stages[id] = name;
}
export const stageFor = (id: string): Backdrop => stages[id] ?? 'ink';
export const stagePath = (id: string) => '/assets/arena/' + stageFor(id) + '.webp';
export const sceneStyle = (id: string) => {
  const [edge, flare] = palettes[stageFor(id)];
  return {
    '--scene-art': 'url("' + assetUrl(stagePath(id)) + '")',
    '--scene-edge': edge,
    '--scene-spark': flare,
  } as React.CSSProperties;
};
