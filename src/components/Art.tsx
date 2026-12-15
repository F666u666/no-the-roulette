import { useEffect, useState } from 'react';
import { assets } from '../data/assets';
import { assetUrl } from '../data/assetUrl';
import type { Fighter, Player } from '../models/types';
import { fighterById as original } from '../data/fighters';
import { trainer, aegis, aegisForms } from '../data/slots';

type ArtProps = { fighter: Fighter; portrait?: boolean };
export function FighterArt({ fighter, portrait = false }: ArtProps) {
  // Composite tickets have one hit target and one accessible name. Keep
  // both original image files so old histories can still use either artwork.
  if (fighter.id === aegis && fighter.number !== original[aegis].number)
    return (
      <span
        className="fighter-art aegis-pair"
        data-portrait={portrait}
        data-fighter-id={aegis}
        aria-hidden="true"
      >
        {aegisForms.map((id) => (
          <span key={id}>
            <ImageAsset fighter={original[id]} portrait={portrait} />
          </span>
        ))}
      </span>
    );
  if (fighter.id === trainer && fighter.number !== original[trainer].number)
    return (
      <span
        className="fighter-art trainer-party"
        data-portrait={portrait}
        data-fighter-id={trainer}
        aria-hidden="true"
      >
        <span className="trainer-back">
          <ImageAsset fighter={original['35']} portrait={portrait} />
        </span>
        <span className="trainer-left">
          <ImageAsset fighter={original['34']} portrait={portrait} />
        </span>
        <span className="trainer-front">
          <ImageAsset fighter={original['33']} portrait={portrait} />
        </span>
      </span>
    );
  return <ImageAsset fighter={fighter} portrait={portrait} />;
}
function ImageAsset({ fighter, portrait = false }: ArtProps) {
  const src = assetUrl(portrait ? fighter.portraitPath : fighter.imagePath);
  const [failed, setFailed] = useState<string | null>(null);
  const [retry, setRetry] = useState<{ url: string; attempt: number } | null>(null);
  const attempt = retry?.url === src ? retry.attempt : 0;
  useEffect(() => {
    if (failed !== src || attempt > 1 || src.startsWith('data:')) return;
    const timer = setTimeout(
      () => {
        setRetry({ url: src, attempt: attempt + 1 });
        setFailed(null);
      },
      120 * (attempt + 1),
    );
    return () => clearTimeout(timer);
  }, [failed, src, attempt]);
  if (failed === src && (attempt > 1 || src.startsWith('data:'))) {
    return (
      <span className="missing-fighter-asset" role="alert">
        missing-fighter-assets: {fighter.name}
      </span>
    );
  }
  return (
    <img
      key={attempt}
      className="fighter-art"
      src={src}
      data-fighter-id={fighter.id}
      alt=""
      draggable={false}
      decoding={portrait ? 'async' : 'auto'}
      onError={() => setFailed(src)}
    />
  );
}
export function PlayerArt({ player }: { player: Player }) {
  return (
    <img
      className="player-art"
      src={assetUrl(assets.player(player.id, player.icon))}
      alt=""
      draggable={false}
      onError={(e) => {
        const fallback = assetUrl(`/assets/mascots/${player.icon}.svg`);
        if (e.currentTarget.getAttribute('src') !== fallback) e.currentTarget.src = fallback;
      }}
    />
  );
}
