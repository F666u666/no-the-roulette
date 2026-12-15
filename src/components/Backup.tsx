import { useRef, useState } from 'react';
import type { AppData } from '../models/types';
import { backupText, parseBackup, download } from '../services/backup';
import { Dialog } from './Primitives';
import { DownloadSimple, UploadSimple } from '@phosphor-icons/react';
export function Backup({ data, restore }: { data: AppData; restore: (data: AppData) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const [pending, preview] = useState<AppData | null>(null);
  const [error, setError] = useState('');
  const [agree, confirm] = useState(false);
  function save() {
    const file = new Blob([backupText(data)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    download(url, 'roulette-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return (
    <section className="backup">
      <h3>バックアップ</h3>
      <p>全員の名前・候補・抽選履歴・ポイントをファイルに保存</p>
      <div>
        <button className="secondary" onClick={save}>
          <DownloadSimple />
          保存
        </button>
        <button className="secondary" onClick={() => picker.current?.click()}>
          <UploadSimple />
          復元
        </button>
      </div>
      <input
        type="file"
        accept=".json,application/json"
        ref={picker}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            setError('');
            confirm(false);
            preview(parseBackup(await file.text()));
          } catch {
            setError('読み込めませんでした。脳THEルーレットのバックアップを選んでください。');
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
      {pending && (
        <Dialog title="バックアップを復元" onClose={() => preview(null)}>
          <p>
            現在の {data.players.length}人・履歴{data.drawHistory.length}
            件を置き換えます。元に戻すには現在のファイルが必要です。
          </p>
          <button className="secondary" onClick={save}>
            現在のデータを保存
          </button>
          <p>
            復元する内容 {pending.players.length}人・履歴{pending.drawHistory.length}件
          </p>
          <p>
            {pending.players
              .slice(0, 5)
              .map((p) => p.name)
              .join(' / ')}
            {pending.players.length > 5 ? ' ほか' : ''}
          </p>
          {pending.players.some((p) => !p.candidates.length) && (
            <p role="status">
              候補が空のメンバーがいます。復元後に候補を選んでください。Miiは抽選対象外です。
            </p>
          )}
          <label>
            <input type="checkbox" checked={agree} onChange={(e) => confirm(e.target.checked)} />
            全員のデータを置き換える
          </label>
          <div className="dialog-actions">
            <button className="secondary" onClick={() => preview(null)}>
              キャンセル
            </button>
            <button className="danger" disabled={!agree} onClick={() => restore(pending)}>
              復元する
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
