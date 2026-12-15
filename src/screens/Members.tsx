import { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { sceneStyle, stageFor } from '../services/backdrop';
import { DrawStage } from '../components/DrawStage';
import type { Entry } from '../services/spin';
import { FighterArt } from '../components/Art';
import { IllustratedCut } from '../components/IllustratedCut';
import { isPainted, cutCue } from '../services/cutIn';
import { StageArt } from '../components/StageArt';
import { AppealRoom } from './AppealRoom';
import { appealIds, canAppeal } from '../services/appeals';
import { cast, soundFor, eligibleIds } from '../services/casting';
import { assetUrl } from '../data/assetUrl';
import { fighterById, fighters } from '../data/lineup';
import {
  GearSix,
  PencilSimple,
  ClockCounterClockwise,
  CardsThree,
  CaretLeft,
  CaretRight,
  X,
  ArrowRight,
  MusicNotes,
  Play,
} from '@phosphor-icons/react';
import type { AppData } from '../models/types';
import { SoundToggle, Switch } from '../components/Primitives';
import { playSound, hush, duckMusic } from '../services/audio';

import { AnimatedNumber } from '../components/AnimatedNumber';

const horizontalTouch = (touch: React.Touch) =>
  window.innerWidth < window.innerHeight ? touch.clientY : touch.clientX;
function Gallery({
  start,
  close,
  sound,
  duration,
}: {
  start: number;
  close: () => void;
  sound: boolean;
  duration: number;
}) {
  const [room, openRoom] = useState(false);
  const roomKey = useRef<HTMLButtonElement>(null);
  const [demo, setDemo] = useState<Entry[] | null>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const launched = useRef(false);
  function preview() {
    if (launched.current || !duration) return;
    launched.current = true;
    hush();
    playSound('start', sound);
    setDemo([
      {
        seat: 0,
        playerName: 'ファイター図鑑',
        playerId: 'demo',
        winner: selected.id,
        candidates: fighters.map((f) => f.id),
      },
    ]);
  }
  useEffect(() => {
    if (!demo) {
      if (launched.current) launch.current?.focus({ preventScroll: true });
      launched.current = false;
      return;
    }
    duckMusic(true);
    if (!duration) setDemo(null);
    return () => duckMusic(false);
  }, [demo, duration]);
  const [index, setIndex] = useState(start);
  const selected = fighters[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const origin = useRef<number | null>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const row = strip.current!;
    const target = row.children[index] as HTMLElement;
    row.scrollLeft = target.offsetLeft - (row.clientWidth - target.clientWidth) / 2;
  }, [index]);
  function change(next: number) {
    setIndex((next + fighters.length) % fighters.length);
    playSound('select', sound);
  }
  return (
    <dialog
      className="guide"
      ref={dialog}
      aria-label="ファイター図鑑"
      onCancel={(e) => {
        e.preventDefault();
        if (room) openRoom(false);
        else if (demo) {
          hush();
          setDemo(null);
        } else close();
      }}
      onKeyDown={(e) => {
        if (demo || room) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          change(index - 1);
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          change(index + 1);
        }
      }}
    >
      {room && (
        <AppealRoom
          sound={sound}
          initial={canAppeal(selected.id) ? selected.id : '60'}
          back={() => {
            openRoom(false);
            requestAnimationFrame(() => roomKey.current?.focus({ preventScroll: true }));
          }}
        />
      )}
      <div className="guide-inner" hidden={!!demo || room}>
        <header>
          <CardsThree size={24} /> ファイター図鑑
          {duration > 0 && (
            <button ref={roomKey} className="cabinet-key appeal-key" onClick={() => openRoom(true)}>
              アピール {appealIds.length}体
            </button>
          )}
          {duration > 0 && (
            <button
              ref={launch}
              className="cabinet-key demo-play"
              aria-label={selected.name + 'の登場演出を見る'}
              onClick={preview}
            >
              <Play weight="fill" />
              <span>登場演出</span>
            </button>
          )}
          <button className="cabinet-key guide-close" onClick={close} aria-label="図鑑を閉じる">
            <X weight="bold" />
          </button>
        </header>
        <section
          className="guide-field"
          onTouchStart={(e) => {
            origin.current = horizontalTouch(e.touches[0]);
          }}
          onTouchEnd={(e) => {
            if (origin.current !== null) {
              const dx = horizontalTouch(e.changedTouches[0]) - origin.current;
              if (Math.abs(dx) > 48) change(index - Math.sign(dx));
            }
            origin.current = null;
          }}
        >
          <button
            aria-label="前のファイター"
            className="cabinet-key"
            onClick={() => change(index - 1)}
          >
            <CaretLeft weight="bold" />
          </button>
          <div
            className="guide-figure"
            key={index}
            style={sceneStyle(selected.id)}
            data-scene={stageFor(selected.id)}
          >
            <FighterArt fighter={selected} />
            <div aria-live="polite">
              <b>No. {selected.number}</b>
              <strong>{selected.name}</strong>
              <small>{selected.english}</small>
            </div>
          </div>
          <button
            aria-label="次のファイター"
            className="cabinet-key"
            onClick={() => change(index + 1)}
          >
            <CaretRight weight="bold" />
          </button>
        </section>
        <div className="guide-strip" ref={strip}>
          {fighters.map((f, i) => (
            <button
              key={f.id}
              aria-label={f.name}
              aria-pressed={i === index}
              onClick={() => change(i)}
            >
              <FighterArt fighter={f} portrait />
            </button>
          ))}
        </div>
      </div>
      {demo && duration > 0 && (
        <DrawStage
          entries={demo}
          mode="demo"
          soundOn={sound}
          duration={duration}
          onDone={() => setDemo(null)}
        />
      )}
    </dialog>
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
  selectAll,
  sequential,
  setSequential,
  canAnimate,
  duration,
  music,
  toggleMusic,
  edit,
  initialFocus,
  onFocusPlayer,
}: {
  data: AppData;
  toggle: (id: string) => void;
  settings: () => void;
  history: () => void;
  exclude: () => void;
  sound: () => void;
  music: boolean;
  toggleMusic: () => void;
  start: () => void;
  busy: boolean;
  selectAll: () => void;
  sequential: boolean;
  setSequential: (value: boolean) => void;
  canAnimate: boolean;
  duration: number;
  edit: (id: string) => void;
  initialFocus?: string;
  onFocusPlayer?: (id: string) => void;
}) {
  useEffect(() => {
    const bay = new Image();
    bay.src = assetUrl('/assets/arena/tunnel.webp');
    void bay.decode?.().catch(() => {});
  }, []);
  const count = data.selected.length;
  const ready = data.players.filter((p) => data.selected.includes(p.id));
  const [guide, setGuide] = useState<number | null>(null);
  const [focus, localFocus] = useState(initialFocus ?? '');
  const setFocus = (id: string) => {
    localFocus(id);
    onFocusPlayer?.(id);
  };
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const lineup = cast(ready, focus, previews, data.excludePrevious);
  const { views, spotlight, pool, exhibit, solo } = lineup;
  const active = spotlight.player;
  const rail = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<number | null>(null);
  const lastCue = useRef(-Infinity);
  const [pose, setPose] = useState({ id: '', fighter: '', serial: 0 });
  const celebrate = (who: string, fighter: string) => {
    if (!canAnimate || performance.now() - lastCue.current < 560) return;
    lastCue.current = performance.now();
    setPose((old) => ({ id: who, fighter, serial: old.serial + 1 }));
    playSound('reveal', data.sound, 1, soundFor(fighter), isPainted(fighter) ? cutCue : 0);
  };
  function swipe(e: React.TouchEvent, side: number) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start === null || !e.changedTouches.length) return;
    const delta = horizontalTouch(e.changedTouches[0]) - start;
    const { player, fighter, id } = views[side];
    if (Math.abs(delta) < 38 || !player || !fighter) return;
    const candidates = eligibleIds(player, data.excludePrevious);
    if (candidates.length < 2) return;
    const current = candidates.indexOf(fighter.id);
    const next = candidates[(current - Math.sign(delta) + candidates.length) % candidates.length];
    setFocus(player.id);
    setPose((prev) => ({ ...prev, id: '' }));
    setPreviews((prev) => ({ ...prev, [solo ? spotlight.id : id]: next }));
    playSound('select', data.sound);
  }
  // Keep the highlighted portrait visible when switching between players.
  useLayoutEffect(() => {
    const el = rail.current;
    const cursor = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !cursor || exhibit) return;
    if (
      cursor.offsetTop < el.scrollTop ||
      cursor.offsetTop + cursor.offsetHeight > el.scrollTop + el.clientHeight
    ) {
      el.scrollTop = cursor.offsetTop - (el.clientHeight - cursor.offsetHeight) / 2;
    }
  }, [spotlight.id, spotlight.fighter?.id, exhibit]);
  const turn = (n: number) => {
    if (!ready.length) return;
    setFocus(ready[(n + ready.length) % ready.length].id);
    playSound('select', data.sound);
  };
  const show = (id: string) => {
    if (spotlight.fighter?.id === id && active && canAnimate) {
      celebrate(spotlight.id, id);
      return;
    }
    setPose((prev) => ({ ...prev, id: '' }));
    setPreviews((prev) => ({ ...prev, [spotlight.id]: id }));
    playSound('select', data.sound);
  };
  const poolShape =
    pool.length <= 4
      ? 'few'
      : pool.length <= 6
        ? 'six'
        : pool.length <= 8
          ? 'eight'
          : pool.length <= 10
            ? 'ten'
            : pool.length <= 12
              ? 'twelve'
              : 'full';
  return (
    <main className="arcade" id="main-content" data-exhibit={exhibit}>
      <div className="garage-scene" data-lit={exhibit ? 'both' : spotlight.side} aria-hidden="true">
        <i />
        <i />
      </div>
      <header className="cabinet">
        <button
          className="identity gallery-open"
          onClick={() => {
            setGuide(0);
            playSound('select', data.sound);
          }}
          aria-label="ファイター図鑑を開く"
        >
          <img src={assetUrl('/assets/icons/icon-192.png')} alt="" />
          <span>
            脳<span>THE</span>ルーレット
          </span>
          <span className="gallery-key">
            <CardsThree /> 図鑑
          </span>
        </button>
        <h1>
          <span className="accessible">脳THEルーレット </span>
          <span lang="en" className="screen-brand">
            Fighter <em>Select</em>
          </span>
        </h1>
        <nav aria-label="メニュー">
          <button
            className="cabinet-key music-button"
            onClick={toggleMusic}
            aria-pressed={music}
            aria-label={music ? 'BGMをOFF' : 'BGMをON'}
          >
            <MusicNotes weight={music ? 'fill' : 'regular'} />
            <span>BGM</span>
          </button>
          <SoundToggle enabled={data.sound} onClick={sound} />
          <button className="cabinet-key" aria-label="履歴" onClick={history}>
            <ClockCounterClockwise />
            <span>履歴</span>
          </button>
          <button className="cabinet-key" aria-label="設定" onClick={settings}>
            <GearSix />
            <span>設定</span>
          </button>
        </nav>
      </header>

      <section
        className="audition"
        data-half={solo && !views[1].fighter}
        aria-label="ファイター選択"
      >
        {views.map(({ fighter, side, player, seat, selected, count: available }) =>
          solo && side === 1 && !fighter ? null : (
            <button
              key={side}
              className="stage-side"
              data-scene={fighter ? stageFor(fighter.id) : undefined}
              style={fighter ? sceneStyle(fighter.id) : undefined}
              data-paint={fighter && isPainted(fighter.id) ? fighter.id : undefined}
              data-side={side}
              data-current={selected}
              onTouchStart={(e) => {
                swipeStart.current = e.touches.length === 1 ? horizontalTouch(e.touches[0]) : null;
              }}
              onTouchEnd={(e) => swipe(e, side)}
              onTouchCancel={() => {
                swipeStart.current = null;
              }}
              aria-label={
                player && selected && fighter && canAnimate
                  ? player.name + 'の' + fighter.name + 'の登場をプレビュー'
                  : player
                    ? solo && side === 1
                      ? (fighter?.name ?? '') + 'をプレビューに切り替え'
                      : player.name + 'の候補を見る'
                    : 'ファイター図鑑を開く　' + fighter?.name
              }
              onClick={() => {
                if (!player) {
                  playSound('select', data.sound);
                  setGuide(fighter?.order ?? 0);
                } else if (selected && fighter && canAnimate) celebrate(views[side].id, fighter.id);
                else if (solo && fighter) show(fighter.id);
                else turn(seat - 1);
              }}
            >
              {fighter && (
                <>
                  <div className="fighter-call" key={fighter.id}>
                    <strong lang="en" data-long={fighter.english.length >= 11}>
                      {fighter.english}
                    </strong>
                    <span>{fighter.name}</span>
                  </div>
                  {isPainted(fighter.id) ? (
                    <IllustratedCut
                      key={
                        'print' + fighter.id + ':' + (pose.id === views[side].id ? pose.serial : 0)
                      }
                      id={fighter.id}
                      format="portrait"
                      mode={canAnimate ? 'play' : 'still'}
                    />
                  ) : (
                    <StageArt
                      key={
                        'art' + fighter.id + ':' + (pose.id === views[side].id ? pose.serial : 0)
                      }
                      fighter={fighter}
                      blue={side === 1}
                      mode={
                        !canAnimate
                          ? 'still'
                          : pose.id === views[side].id && pose.fighter === fighter.id
                            ? 'arrival'
                            : 'preview'
                      }
                    />
                  )}
                </>
              )}
              {player && (!solo || side === 0) && (
                <div className="spot-user">
                  <b>{seat}P</b>
                  <strong>{player.name}</strong>
                  <span>{available}体</span>
                </div>
              )}
              {player && !available && (
                <span className="no-pick">
                  {player.candidates.length ? '前回除外で候補なし' : '候補を選んでください'}
                </span>
              )}
            </button>
          ),
        )}
        <div className="cast-palette" data-blue={spotlight.side === 1}>
          <div className="cast-heading">
            {count > 1 && (
              <button aria-label="前の参加者の候補" onClick={() => turn(lineup.focus - 1)}>
                <CaretLeft weight="bold" />
              </button>
            )}
            <span>
              {active ? (
                <>
                  <b>{lineup.focus + 1}P</b> {active.name}
                </>
              ) : (
                'ファイター一覧'
              )}
            </span>
            <strong>{pool.length}体</strong>
            {active && (
              <button
                className="edit-pool"
                onClick={() => edit(active.id)}
                aria-label={active.name + 'の候補を編集'}
              >
                <PencilSimple weight="bold" />
                編集
              </button>
            )}
            {count > 1 && (
              <button aria-label="次の参加者の候補" onClick={() => turn(lineup.focus + 1)}>
                <CaretRight weight="bold" />
              </button>
            )}
          </div>
          <div
            className="cast-window"
            ref={rail}
            key={spotlight.id}
            data-palette={poolShape}
            role="group"
            aria-label={active ? active.name + 'の有効な候補' : 'ファイタープレビュー'}
          >
            {pool.map((id) => {
              const fighter = fighterById[id];
              const occupant =
                views.find((v) => v.fighter?.id === id && v.selected) ??
                views.find((v) => v.fighter?.id === id);
              return (
                <button
                  key={id}
                  className="cast-portrait"
                  aria-label={fighter.name + 'をプレビュー'}
                  aria-pressed={id === spotlight.fighter?.id}
                  data-side={occupant?.side}
                  onClick={() => show(id)}
                >
                  <FighterArt fighter={fighter} portrait />
                  {occupant && !solo && !exhibit && <b>{occupant.seat}P</b>}
                </button>
              );
            })}
            {!pool.length && (
              <p>
                前回除外をオフにするか
                <br />
                候補を増やしてください
              </p>
            )}
          </div>
          <button
            className="start strike-button"
            disabled={!count || busy || !pool.length}
            onClick={start}
            aria-label={count ? count + '人で抽選する' : '抽選する'}
          >
            <span className="strike-face">
              <b>{count ? count + '人で抽選する' : '参加者を選択'}</b>
              <ArrowRight weight="bold" />
            </span>
          </button>
        </div>
      </section>
      <section className="lineup" aria-labelledby="member-title">
        <header className="roster-head">
          <h2 id="member-title">参加者</h2>
          <div className="entry-count" aria-label={count + '人が参加中'}>
            <AnimatedNumber value={count} />
            <span> / {data.players.length}</span>
          </div>
          {!!data.players.length && (
            <button
              onClick={() => {
                selectAll();
                setFocus('');
                playSound('select', data.sound);
              }}
            >
              {count === data.players.length ? '全解除' : '全選択'}
            </button>
          )}
          <button onClick={settings} aria-label="メンバー・候補キャラを編集">
            <PencilSimple />
            メンバー編集
          </button>
          <div className="draw-options">
            <Switch label="前回除外" checked={data.excludePrevious} onChange={exclude} />
            {canAnimate && ready.length > 1 && (
              <Switch
                label="1人ずつ発表"
                checked={sequential}
                onChange={() => setSequential(!sequential)}
              />
            )}
          </div>
        </header>
        <div
          className="lineup-list"
          data-extra={data.players.length > 10}
          style={
            { '--roster': Math.max(1, Math.min(10, data.players.length)) } as React.CSSProperties
          }
        >
          {data.players.map((p) => {
            const seat = ready.findIndex((q) => q.id === p.id) + 1;
            const onStage = seat && views.find((v) => v.player?.id === p.id)?.fighter;
            return (
              <button
                key={p.id}
                className="member-card"
                aria-label={p.name + ' 候補 ' + p.candidates.length + '体'}
                data-seat={!seat ? 'off' : seat % 2 ? 'left' : 'right'}
                data-long={Array.from(p.name).length >= 6}
                aria-pressed={!!seat}
                onClick={() => {
                  toggle(p.id);
                  if (!seat) setFocus(p.id);
                }}
              >
                {!!onStage && (
                  <span className="seat-image">
                    <FighterArt fighter={onStage} portrait />
                  </span>
                )}
                <span className="member-copy">
                  <strong>{p.name}</strong>
                  <small>候補 {p.candidates.length}</small>
                </span>
                {!!seat && (
                  <b key={seat} className="player-flag">
                    {seat}P
                  </b>
                )}
              </button>
            );
          })}
          {!data.players.length && (
            <button className="add-empty" onClick={settings}>
              プレイヤーを追加
            </button>
          )}
        </div>
      </section>
      {guide !== null && (
        <Gallery
          start={guide}
          close={() => setGuide(null)}
          sound={data.sound}
          duration={canAnimate ? duration : 0}
        />
      )}
    </main>
  );
}
