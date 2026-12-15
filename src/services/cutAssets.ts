import { assetUrl } from '../data/assetUrl';
import { plates, type PaintedFighter, type Plates } from './cutIn';

// Reuse the decoded frames between the quick cut, the results and a replay.
// A refused or dropped request must not poison subsequent attempts.
const shots = new Map<PaintedFighter, Promise<Plates>>();
function loadImage(path: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      if (im.decode)
        void im.decode().then(
          () => resolve(im),
          () => (im.naturalWidth ? resolve(im) : reject(new Error(path))),
        );
      else resolve(im);
    };
    im.onerror = () => reject(new Error(path));
    im.src = assetUrl(path);
  });
}
export function getArt(id: PaintedFighter) {
  const found = shots.get(id);
  if (found) return found;
  const shot = plates(id);
  const placed = Promise.all([
    loadImage(shot.art),
    loadImage(shot.action),
    loadImage(shot.lettering),
  ])
    .then(([art, action, lettering]) => ({ art, action, lettering }))
    .catch((err) => {
      shots.delete(id);
      throw err;
    });
  shots.set(id, placed);
  return placed;
}
export function preloadCut(id: PaintedFighter) {
  void getArt(id).catch(() => {
    /* The full-size portrait remains on-screen if the animation cannot load. */
  });
}
