import { useState } from 'react';
import { FighterArt } from '../components/Art';
import { fighterById, fighters } from '../data/fighters';
import {
  Check,
  GearSix,
  PencilSimple,
  Shuffle,
  ClockCounterClockwise,
  CaretLeft,
  CaretRight,
  Moon,
  Sun,
  ArrowRight,
} from '@phosphor-icons/react';
import type { AppData } from '../models/types';
import { SoundToggle, Switch } from '../components/Primitives';

import { featured, portraitFor } from '../data/portraits';
const gallery = [...featured, ...fighters.map((f) => f.id).filter((id) => !featured.includes(id))];

function Cover() {
  const [index, setIndex] = useState(0);
  const fighter = fighterById[gallery[index]];
  const step = (n: number) => setIndex((i) => (i + n + gallery.length) % gallery.length);
  return (
    <section className="cover" aria-label="ファイター図鑑">
      <div className="dial" aria-hidden="true">
        <svg viewBox="0 0 500 500" fill="none" stroke="currentColor">
          <circle cx="250" cy="250" r="244" opacity=".45" />
          <circle cx="250" cy="250" r="206" strokeWidth="13" strokeDasharray="1.1 6.09" />
          <circle cx="250" cy="250" r="186" strokeWidth="19" strokeDasharray="2 95.39" />
          <circle cx="250" cy="250" r="169" opacity=".65" />
          <path
            d="M250 6A244 244 0 0 1 494 250M250 494A244 244 0 0 1 6 250"
            strokeWidth="5"
            transform="rotate(22 250 250)"
          />
          <path d="M240 26h20l-10 17z" fill="currentColor" />
        </svg>
      </div>
      <div className="cover-type" aria-hidden="true">
        <strong>FIGHTER</strong>
        <strong>ROULETTE</strong>
      </div>
      <div className="cover-image">
        <FighterArt fighter={fighter} />
      </div>
      <div className="cover-controls">
        <button aria-label="前のファイター" onClick={() => step(-1)}>
          <CaretLeft weight="bold" />
        </button>
        <span aria-live="polite">
          <small>NO. {fighter.number}</small>
          {fighter.name}
        </span>
        <button aria-label="次のファイター" onClick={() => step(1)}>
          <CaretRight weight="bold" />
        </button>
      </div>
    </section>
  );
}
export function Members({
  data,
  toggle,
  settings,
  history,
  exclude,
  sound,
  start,
  busy,
  dark,
  theme,
  selectAll,
}: {
  data: AppData;
  toggle: (id: string) => void;
  settings: () => void;
  history: () => void;
  exclude: () => void;
  sound: () => void;
  start: () => void;
  busy: boolean;
  dark: boolean;
  theme: () => void;
  selectAll: () => void;
}) {
  const count = data.selected.length;
  return (
    <>
      <header className="mast">
        <div className="wordmark">
          <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
            <circle
              cx="18"
              cy="18"
              r="14"
              stroke="currentColor"
              fill="none"
              strokeWidth="4.6"
              strokeDasharray="58 8 14 8"
              transform="rotate(-44 18 18)"
            />
            <path d="M28 7 22 21 8 28 14 14Z" fill="currentColor" />
            <circle cx="18" cy="18" r="2.5" fill="var(--surface)" />
          </svg>
          脳THEルーレット
        </div>
        <nav aria-label="メニュー">
          <button onClick={theme} aria-label={dark ? 'ライトモード' : 'ダークモード'}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button onClick={history}>
            <ClockCounterClockwise />
            <span>履歴</span>
          </button>
          <button onClick={settings} aria-label="設定">
            <GearSix />
            <span>設定</span>
          </button>
        </nav>
      </header>
      <main className="arena" id="main-content">
        <Cover />
        <section className="lineup" aria-labelledby="member-title">
          <header>
            <h1 id="member-title">参加者を選ぶ</h1>
            {!!data.players.length && (
              <button onClick={selectAll}>
                {count === data.players.length ? '全解除' : '全選択'}
              </button>
            )}
            <button onClick={settings} aria-label="メンバー・候補キャラを編集">
              <PencilSimple size={16} />
              編集
            </button>
          </header>
          <div className="lineup-list">
            {data.players.map((p, i) => {
              const active = data.selected.includes(p.id);
              const portrait = portraitFor(p, i);
              return (
                <button
                  key={p.id}
                  className="member-card"
                  aria-pressed={active}
                  onClick={() => toggle(p.id)}
                >
                  <span className="portrait">
                    {portrait && <FighterArt portrait fighter={portrait} />}
                  </span>
                  <span className="member-copy">
                    <strong>{p.name}</strong>
                    <small>候補 {p.candidates.length}体</small>
                  </span>
                  <span className="ready-check">{active && <Check size={14} weight="bold" />}</span>
                </button>
              );
            })}
            {!data.players.length && (
              <button className="secondary" onClick={settings}>
                プレイヤーを追加
              </button>
            )}
          </div>
          <footer className="launch">
            <div>
              <Switch label="前回キャラを除外" checked={data.excludePrevious} onChange={exclude} />
              <SoundToggle enabled={data.sound} onClick={sound} />
            </div>
            <button className="primary start" disabled={!count || busy} onClick={start}>
              <Shuffle size={23} weight="bold" />
              <span>{count ? count + '人で抽選する' : '抽選する'}</span>
              <ArrowRight size={22} weight="bold" />
            </button>
          </footer>
        </section>
      </main>
    </>
  );
}
