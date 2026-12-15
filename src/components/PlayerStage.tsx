import { CloseUp } from './CloseUp';
import { AnimatedNumber } from './AnimatedNumber';
import type { Fighter, Player } from '../models/types';
import type { ReactNode } from 'react';

export function PlayerStage({
  player,
  fighter,
  children,
}: {
  player: Player;
  fighter?: Fighter;
  children: ReactNode;
}) {
  return (
    <section className="player-stage">
      {fighter && (
        <div className="player-lens" key={player.id + fighter.id}>
          <span className="player-word" aria-hidden="true">
            {fighter.english}
          </span>
          <CloseUp fighter={fighter} />
        </div>
      )}
      <div className="player-credit" aria-live="polite">
        {fighter && (
          <p>
            {player.lastFighter === fighter.id ? '前回' : '候補'} · {fighter.name}
          </p>
        )}
        <div>
          <strong>{player.name}</strong>
          <span>
            候補{' '}
            <b>
              <AnimatedNumber value={player.candidates.length} />
            </b>{' '}
            体
          </span>
        </div>
      </div>
      <div className="option-actions">{children}</div>
    </section>
  );
}
