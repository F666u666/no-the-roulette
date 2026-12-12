import { useEffect, useState } from 'react';
import { ShareNetwork, DownloadSimple } from '@phosphor-icons/react';
import type { Stats } from '../services/stats';
import { formatPoints } from '../services/drawHistory';
import { assetUrl } from '../data/assetUrl';
import { Dialog } from './Primitives';
import { download } from '../services/backup';

async function poster(name: string, stats: Stats) {
  const best = stats.leaders[0];
  const img = new Image();
  img.src = assetUrl(best.fighter.imagePath);
  await Promise.all([img.decode(), document.fonts.ready]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d')!;
  const ink = '#11283d',
    blue = '#315e85';
  function write(
    text: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    latin = false,
    w = 928,
  ) {
    c.fillStyle = color;
    c.font =
      '700 ' + size + 'px "' + (latin ? 'Barlow Condensed' : 'Noto Sans JP') + '",sans-serif';
    c.fillText(text, x, y, w);
  }
  c.fillStyle = '#e5eff8';
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = '#d3e4f4';
  c.beginPath();
  c.moveTo(920, 0);
  c.lineTo(1080, 0);
  c.lineTo(1080, 1000);
  c.lineTo(260, 1000);
  c.fill();
  write('脳THEルーレット', 72, 90, 34);
  write(stats.title, 72, 152, 30, blue);
  write(name, 72, 265, 72);
  write('MATCH', 65, 455, 155, ink, true, 405);
  write('REPORT', 65, 596, 155, blue, true, 405);
  c.strokeStyle = '#90b0ca';
  c.lineWidth = 14;
  c.setLineDash([2, 12]);
  c.beginPath();
  c.arc(787, 655, 315, 0, Math.PI * 2);
  c.stroke();
  const s = Math.min(562 / img.naturalWidth, 695 / img.naturalHeight);
  c.drawImage(
    img,
    783 - (img.naturalWidth * s) / 2,
    644 - (img.naturalHeight * s) / 2,
    img.naturalWidth * s,
    img.naturalHeight * s,
  );
  write('獲得ptトップ', 72, 800, 32, blue);
  write(best.fighter.name, 72, 866, 48, ink, false, 410);
  write(best.wins + '勝 ' + best.losses + '敗   ' + formatPoints(best.points), 72, 927, 32);
  c.fillStyle = ink;
  c.fillRect(0, 1000, 1080, 350);
  write(stats.total.wins + '勝 ' + stats.total.losses + '敗', 72, 1152, 76, 'white', false, 455);
  write(formatPoints(stats.total.points), 582, 1152, 116, '#aad6ff', true, 420);
  write(
    '勝率 ' +
      stats.rate.toFixed(1) +
      '%     /     最長 ' +
      stats.best +
      '連勝     /     ' +
      stats.total.recorded +
      '試合',
    72,
    1270,
    40,
    '#ddeefa',
  );
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), 'image/png'),
  );
}
export function Report({ name, stats, close }: { name: string; stats: Stats; close: () => void }) {
  const [file, set] = useState<File>();
  const [url, preview] = useState('');
  const [error, fail] = useState('');
  useEffect(() => {
    let live = true,
      src = '';
    poster(name, stats)
      .then((blob) => {
        if (!live) return;
        const f = new File([blob], 'roulette-report.png', { type: 'image/png' });
        src = URL.createObjectURL(f);
        set(f);
        preview(src);
      })
      .catch(() => {
        if (live) fail('画像を作れませんでした。ファイター画像の読み込みを確認してください。');
      });
    return () => {
      live = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [name, stats]);
  return (
    <Dialog title="戦績をシェア" onClose={close}>
      {url ? (
        <img className="report" src={url} alt={name + 'の戦績画像'} />
      ) : (
        !error && <p>画像を作成中…</p>
      )}
      {error && <p role="alert">{error}</p>}
      {file && (
        <div className="dialog-actions">
          <button className="secondary" onClick={() => download(url, file.name)}>
            <DownloadSimple />
            画像を保存
          </button>
          {navigator.canShare?.({ files: [file] }) && (
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.share({ files: [file] });
                } catch (e) {
                  if ((e as Error).name !== 'AbortError')
                    fail('共有できませんでした。画像を保存して送れます。');
                }
              }}
            >
              <ShareNetwork />
              共有
            </button>
          )}
        </div>
      )}
      <button className="text-button" onClick={close}>
        閉じる
      </button>
    </Dialog>
  );
}
