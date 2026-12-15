import type { Fighter } from '../models/types';
import { getFraming } from '../data/framing';
import { FighterArt } from './Art';
import { aegis } from '../data/slots';

// Translate in the local space of the source, so one cabinet can frame 89 poses.
export function CloseUp({ fighter, tight = false }: { fighter: Fighter; tight?: boolean }) {
  if (fighter.id === aegis || (fighter.id === '33' && fighter.number === '33–35'))
    return (
      <div className="close-up trainer-close" aria-hidden="true">
        <FighterArt fighter={fighter} portrait />
      </div>
    );
  const [x, y, ratio, , , , aspect] = getFraming(fighter.id);
  const zoom = Math.min(tight ? 6.2 : 3.75, Math.max(1.08, (tight ? 78 : 43) / ratio));
  return (
    <div className="close-up" aria-hidden="true">
      <div
        className="face-anchor"
        style={{
          height: zoom * 100 + '%',
          aspectRatio: String(aspect / 100),
          top: tight ? '50%' : '39%',
          translate: '-' + x + '% -' + y + '%',
        }}
      >
        <FighterArt fighter={fighter} />
      </div>
    </div>
  );
}
