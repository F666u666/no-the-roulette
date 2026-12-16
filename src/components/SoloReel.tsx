import { memo } from 'react';
import { FighterArt } from './Art';
import { fighterById } from '../data/lineup';
import type { Reel, Entry } from '../services/spin';
import './solo.css';

// Render a window onto the saved permutation. Position zero is the committed stop.
export const SoloReel = memo(function SoloReel({ entry, reel }: { entry: Entry; reel: Reel }) {
  const n = reel.slots.length;
  const distance = n === 1 ? 0 : Math.min(22, Math.max(n - 1, 12));
  const pad = distance ? 4 : 0;
  return (
    <div
      className="solo-machine"
      data-travel={distance}
      data-pool={n}
      data-blue={entry.seat % 2 === 0}
    >
      <div className="solo-roof" />
      <div className="solo-grid" />
      <div className="solo-ticker">
        <div className="roll-name">
          <b>{entry.seat}P</b>
          <strong>{entry.playerName}</strong>
        </div>
        <em>対象 {n}体</em>
      </div>
      <div className="solo-ring" aria-hidden="true">
        {Array.from({ length: distance + 1 + 2 * pad }, (_, i) => {
          const offset = i - pad - distance;
          const id = reel.slots[(((reel.target + offset) % n) + n) % n];
          const f = fighterById[id];
          return (
            <div className="solo-unit" key={offset} data-offset={offset}>
              <div>
                <FighterArt portrait fighter={f} />
                <span>{f.name}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="solo-sight">
        <i />
        <i />
      </div>
      <div className="solo-readout">
        <b>SOLO DRAW</b>
        <strong>LOCK ON</strong>
        <div />
      </div>
      <div className="solo-pulse" />
    </div>
  );
});

export function mountReel(root: HTMLElement) {
  const drum = root.querySelector<HTMLElement>('.solo-machine')!;
  const progress = drum.querySelector<HTMLElement>('.solo-readout div')!;
  const travel = Number(drum.dataset.travel);
  const reach = Math.min(4.3, Number(drum.dataset.pool) / 2);
  const units = Array.from(drum.querySelectorAll<HTMLElement>('.solo-unit'), (el) => ({
    el,
    offset: Number(el.dataset.offset),
    visible: false,
  }));
  let previous = -1;
  return (elapsed: number, duration: number) => {
    const t = Math.min(1, elapsed / duration);
    const left = travel * (1 - t) ** 1.85;
    const step = Math.round(left);
    progress.style.setProperty('--progress', String(t));
    for (const unit of units) {
      const x = left + unit.offset;
      const a = Math.abs(x);
      const visible = a < reach;
      if (visible !== unit.visible) {
        unit.el.style.visibility = visible ? 'visible' : 'hidden';
        unit.el.toggleAttribute('data-on', visible);
        unit.visible = visible;
      }
      if (!visible) continue;
      const style = unit.el.style;
      style.transform =
        'translate3d(' +
        x * 106 +
        '%,0,' +
        -Math.min(75, a * 18) +
        'cqmin) rotateY(' +
        -Math.sign(x) * Math.min(46, a * 29) +
        'deg)';
      style.opacity = String(Math.max(0, 1 - a * 0.23));
      style.setProperty('--shade', String(Math.min(0.72, a * 0.46)));
    }
    const tick = previous !== step;
    previous = step;
    if (t === 1) {
      drum.dataset.locked = 'true';
      return 'lock';
    }
    if (tick) return 'tick';
  };
}
