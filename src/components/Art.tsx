import { useEffect, useState } from 'react';
import { assets } from '../data/assets';
import { assetUrl } from '../data/assetUrl';
import type { Fighter, Player } from '../models/types';
export function FighterArt({
  fighter,
  portrait = false,
}: {
  fighter: Fighter;
  portrait?: boolean;
}) {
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
