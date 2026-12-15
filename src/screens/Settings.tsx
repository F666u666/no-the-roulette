import { version } from '../../package.json';
import { useRef, useEffect, useState } from 'react';
import { Backup } from '../components/Backup';
import { speeds, type Speed } from '../services/session';
import { isStandalone } from '../data/assetUrl';
import { FighterArt } from '../components/Art';
import { portraitFor } from '../data/portraits';
import { fighterById } from '../data/lineup';
import {
  Plus,
  CloudCheck,
  DownloadSimple,
  SlidersHorizontal,
  PencilSimple,
  Play,
  CaretLeft,
  CaretRight,
  UsersThree,
} from '@phosphor-icons/react';
import type { AppData } from '../models/types';
import { Back, Switch } from '../components/Primitives';
import type { PwaStatus } from '../services/pwa';
import { playSound, hush, duckMusic } from '../services/audio';
import { DrawStage } from '../components/DrawStage';
import { PlayerStage } from '../components/PlayerStage';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { Entry } from '../services/spin';

const tabs = ['メンバー', '演出と音', 'データ', '遊び方'] as const;
type Tab = (typeof tabs)[number];
const guide = [
  [
    '候補の選び方',
    '下の参加者欄を横にスライドして名前を選びます。右端の「＋ 追加」から新しい人を登録できます。',
    '中央の「編集」で候補を変更します。「前回」と表示されたキャラは今回の抽選から外れます。',
  ],
  [
    '抽選のしくみ',
    '1人なら自分が選んだ候補から均等に選びます。前回除外がオンなら本人の直前の1体を外します。',
    '候補が40体なら各2.5%。直前の1体を外すと残り39体から各約2.56%です。タイミングや過去の出現回数で確率は変わりません。',
  ],
  [
    '複数人と再抽選',
    '一斉抽選ではキャラの重複がない組み合わせから同じ確率で選びます。人によって候補が違う場合は各キャラの確率が変わります。',
    '固定した人を除いて引き直せます。1人だけ再抽選するときは他の人の表示キャラを除外しません。',
  ],
  [
    '候補と発表',
    '全83枠。ポケモントレーナーは3体で1枠。ホムラとヒカリも2人で1枠です。Miiは対象外です。',
    '抽選を押すとそのまま発表します。2人以上では「1人ずつ発表」も選べます。どちらも追加の操作は不要です。',
  ],
  [
    '履歴とポイント',
    '勝ち・負けを押すと戦績が記録されます。ボーナスは「詳細」で選べます。再抽選で出たキャラは勝敗を記録したときだけ数えます。',
    '今日の区切りは毎日18時です。日付を変えると以前の履歴を見られます。累計ポイントは残ります。',
  ],
];
type Props = {
  data: AppData;
  back: () => void;
  add: () => void;
  detail: (id: string) => void;
  edit: (id: string) => void;
  focusId: string;
  focusPlayer: (id: string) => void;
  sound: () => void;
  music: boolean;
  toggleMusic: () => void;
  pwa: PwaStatus;
  update: () => void;
  readLink: () => void;
  dark: boolean;
  theme: () => void;
  speed: Speed;
  setSpeed: (s: Speed) => void;
  restore: (d: AppData) => void;
};
export function Settings({
  data,
  back,
  add,
  detail,
  edit,
  focusId,
  focusPlayer,
  sound,
  music,
  toggleMusic,
  pwa,
  update,
  readLink,
  dark,
  theme,
  speed,
  setSpeed,
  restore,
}: Props) {
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const [topic, setTopic] = useState(0);
  const [demo, setDemo] = useState<Entry[] | null>(null);
  const [example, setExample] = useState('');
  const previewKey = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const selectedKey = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const { players } = data;
  const focus =
    players.find((p) => p.id === focusId) ??
    players.find((p) => data.selected.includes(p.id)) ??
    players[0];
  const index = players.indexOf(focus);
  const lead = focus ? portraitFor(focus, index) : undefined;
  const showing =
    tab === '演出と音' && focus?.candidates.includes(example) ? fighterById[example] : lead;
  const disabled = !speeds[speed] || reduced;
  const standalone = isStandalone();
  const current = focus?.candidates.indexOf(showing?.id ?? '') ?? 0;
  function move(delta: number) {
    if (!focus?.candidates.length) return;
    setExample(
      focus.candidates[(current + delta + focus.candidates.length) % focus.candidates.length],
    );
    playSound('select', data.sound);
  }
  function preview() {
    if (!focus || !showing || disabled) return;
    hush();
    playSound('start', data.sound);
    setDemo([
      {
        playerName: focus.name,
        playerId: focus.id,
        seat: 0,
        candidates: focus.candidates,
        winner: showing.id,
      },
    ]);
  }
  useEffect(() => {
    if (!demo) {
      if (returning.current) previewKey.current?.focus({ preventScroll: true });
      returning.current = false;
      return;
    }
    returning.current = true;
    duckMusic(true);
    return () => duckMusic(false);
  }, [demo]);
  useEffect(() => {
    if (reduced && demo) {
      hush();
      setDemo(null);
    }
  }, [reduced, demo]);
  useEffect(() => {
    if (tab === 'メンバー')
      selectedKey.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [tab, focus?.id]);
  if (demo && !disabled)
    return (
      <DrawStage
        mode="demo"
        entries={demo}
        duration={speeds[speed]}
        soundOn={data.sound}
        onDone={() => setDemo(null)}
      />
    );
  return (
    <div className="options" data-blue={index % 2 === 1}>
      <header className="options-roof">
        <Back onClick={back} />
        <h1 lang="en" aria-label="設定">
          OPTIONS
        </h1>
        <nav aria-label="設定カテゴリ">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setExample('');
                playSound('select', data.sound);
              }}
            >
              {t}
            </button>
          ))}
        </nav>
      </header>
      <main key={tab} className="options-body">
        {tab === 'メンバー' && (
          <>
            <section className="console-menu">
              <div className="player-bank">
                {players.map((p, i) => {
                  const actor = portraitFor(p, i);
                  return (
                    <button
                      key={p.id}
                      ref={focus === p ? selectedKey : null}
                      className="player-key"
                      aria-pressed={focus === p}
                      aria-label={p.name}
                      onClick={() => {
                        focusPlayer(p.id);
                        playSound('select', data.sound);
                      }}
                    >
                      <span>{p.name}</span>
                      {actor && <FighterArt fighter={actor} portrait />}
                    </button>
                  );
                })}
                {!players.length && <p>プレイヤーを追加して候補を選んでください</p>}
              </div>
              <div className="option-actions">
                <button onClick={add}>
                  <Plus weight="bold" />
                  プレイヤー追加
                </button>
                <button aria-label="共有リンクを読み込む" onClick={readLink}>
                  <DownloadSimple weight="bold" />
                  リンク読込
                </button>
              </div>
            </section>
            {focus && (
              <PlayerStage player={focus} fighter={showing}>
                <button onClick={() => detail(focus.id)}>
                  <SlidersHorizontal />
                  個人設定
                </button>
                <button className="option-confirm" onClick={() => edit(focus.id)}>
                  <PencilSimple weight="bold" />
                  候補を編集
                </button>
              </PlayerStage>
            )}
          </>
        )}
        {tab === '演出と音' && (
          <>
            <section className="console-menu">
              <div className="sound-controls">
                <Switch label="効果音" checked={data.sound} onChange={sound} />
                <Switch label="BGM　Orbit Line" checked={music} onChange={toggleMusic} />
                <Switch label="履歴・ダイアログを暗くする" checked={dark} onChange={theme} />
                <h2>登場演出の長さ</h2>
                <div className="speed-select">
                  {(Object.keys(speeds) as Speed[]).map((s) => (
                    <button
                      key={s}
                      aria-pressed={speed === s}
                      onClick={() => {
                        setSpeed(s);
                        playSound('select', data.sound);
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {reduced && <p>端末の「視差効果を減らす」が有効です</p>}
              </div>
            </section>
            {focus && showing ? (
              <PlayerStage player={focus} fighter={showing}>
                {focus.candidates.length > 1 && (
                  <button
                    className="actor-step"
                    aria-label="前の候補を表示"
                    onClick={() => move(-1)}
                  >
                    <CaretLeft weight="bold" />
                  </button>
                )}
                <button
                  className="option-confirm"
                  ref={previewKey}
                  onClick={preview}
                  disabled={disabled}
                >
                  <Play weight="fill" />
                  {disabled ? '演出オフ' : '登場を試す'}
                </button>
                {focus.candidates.length > 1 && (
                  <button
                    className="actor-step"
                    aria-label="次の候補を表示"
                    onClick={() => move(1)}
                  >
                    <CaretRight weight="bold" />
                  </button>
                )}
              </PlayerStage>
            ) : (
              <div className="option-info">
                <p>メンバーと候補を登録すると登場演出を試せます</p>
              </div>
            )}
          </>
        )}
        {tab === 'データ' && (
          <>
            <div className="option-info">
              <Backup data={data} restore={restore} />
              <button className="link-entry" onClick={readLink}>
                <UsersThree />
                1人分を共有リンクから読み込む
                <CaretRight />
              </button>
            </div>
            <div className="option-info">
              <h2>
                <CloudCheck />
                {standalone
                  ? 'オフライン版'
                  : pwa.offlineReady
                    ? 'オフライン準備完了'
                    : pwa.error
                      ? 'オフライン準備に失敗'
                      : 'オフライン準備中'}
              </h2>
              {pwa.update && (
                <button className="link-entry" onClick={update}>
                  <DownloadSimple />
                  新しいバージョンを開く
                </button>
              )}
              <p>
                {standalone
                  ? 'このファイルだけで遊べます。ファイルを移動する前にバックアップを保存してください。'
                  : pwa.error
                    ? '通信を確認してアプリを開き直してください。'
                    : 'Safariの共有メニューから「ホーム画面に追加」を選びます。準備が終わると通信なしで遊べます。'}
              </p>
              <p>
                この端末に{players.length}人分のデータを自動保存します · v{version}
              </p>
              {!standalone && (
                <a className="lab-link" href="/effects/index.html">
                  演出ライブラリの実験室
                </a>
              )}
            </div>
          </>
        )}
        {tab === '遊び方' && (
          <>
            <div className="console-menu">
              <div className="command-list">
                {guide.map(([label], i) => (
                  <button
                    key={label}
                    aria-pressed={topic === i}
                    onClick={() => {
                      setTopic(i);
                      playSound('select', data.sound);
                    }}
                  >
                    {label}
                    <CaretRight />
                  </button>
                ))}
              </div>
            </div>
            <article className="option-info" key={topic} aria-live="polite">
              <h2>{guide[topic][0]}</h2>
              <p>{guide[topic][1]}</p>
              <p>{guide[topic][2]}</p>
            </article>
          </>
        )}
      </main>
    </div>
  );
}
