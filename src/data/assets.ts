import index from './asset-index.json';
// Character image paths live in fighters.ts. This registry holds player icons and sounds.
export const assets = {
  player: (id: string, icon: number) =>
    (index.players as Record<string, string>)[id] ?? `/assets/mascots/${icon}.svg`,
  sounds: {
    tick: '/assets/sounds/tick.wav',
    lock: '/assets/sounds/lock.wav',
    reveal: '/assets/sounds/reveal.wav',
    cut: '/assets/sounds/cut.wav',
    rush: '/assets/sounds/rush.wav',
    drop: '/assets/sounds/drop.wav',
    rise: '/assets/sounds/rise.wav',
    focus: '/assets/sounds/focus.wav',
    prism: '/assets/sounds/prism.wav',
    win: '/assets/sounds/win.wav',
    loss: '/assets/sounds/loss.wav',
    start: '/assets/sounds/start.wav',
    reroll: '/assets/sounds/reroll.wav',
    select: '/assets/sounds/select.wav',
  },
};
