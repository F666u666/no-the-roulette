import { useRef, useState, useMemo, useEffect, useLayoutEffect } from 'react';
import { FastForward, Lightning, CaretDoubleRight, Star } from '@phosphor-icons/react';
import { FighterArt } from './Art';
import { StageArt } from './StageArt';
import { entranceFor } from '../services/casting';
import { canAppeal, appealCue } from '../services/appeals';
import { CloseUp } from './CloseUp';
import { assetUrl } from '../data/assetUrl';
import { fighterById } from '../data/fighters';
import { playSound, hush } from '../services/audio';
import {
  displayMs,
  frameAt,
  holdMs,
  markerAt,
  perfectAt,
  reelFor,
  stopDelay,
  targetWidth,
  type Entry,
  type Reel,
} from '../services/spin';

type Scene = {
  entries: Entry[];
  duration: number;
  soundOn: boolean;
  mode: 'auto' | 'tap' | 'replay' | 'demo';
  onDone: (perfects: string[]) => void;
  previous: string[];
};

const cutDelay = 150;
const label = (entry: Entry) => (entry.seat ? entry.seat + 'P' : 'DEMO');
const blueSide = (entry: Entry) => entry.seat > 0 && entry.seat % 2 === 0;

function Scan({ reel, entry }: { reel: Reel; entry: Entry }) {
  return (
    <div className="scan" data-blue={blueSide(entry)}>
      <div className="roll-name">
        <b>{label(entry)}</b>
        <span>{entry.playerName}</span>
      </div>
      <div className="scan-track" aria-hidden="true">
        {reel.slots.map((id) => (
          <div key={id} className="scan-cell">
            <FighterArt portrait fighter={fighterById[id]} />
          </div>
        ))}
      </div>
    </div>
  );
}

// Class updates only at a portrait crossing. All players share one clock.
function mountScan(el: HTMLElement) {
  const cells = el.querySelectorAll<HTMLElement>('.scan-cell');
  let last = -1,
    locked = false;
  return (frame: ReturnType<typeof frameAt>) => {
    if (locked || frame.waiting) return;
    const moved = last !== frame.focus;
    if (moved) {
      cells[last]?.classList.remove('focused');
      cells[frame.focus].classList.add('focused');
      last = frame.focus;
    }
    if (frame.locked) {
      locked = true;
      el.dataset.locked = 'true';
      return 'lock';
    }
    if (moved) return 'tick';
  };
}

function Billboard({
  entry,
  perfect,
  small,
  solo,
  tempo,
}: {
  entry: Entry;
  perfect: boolean;
  small: boolean;
  solo: boolean;
  tempo: number;
}) {
  const fighter = fighterById[entry.winner];
  const blue = blueSide(entry);
  return (
    <article
      className="billboard"
      data-blue={blue}
      data-perfect={perfect}
      data-fighter={entry.winner}
    >
      {!small && (
        <div className="intro-cut" aria-hidden="true">
          <div className="intro-streaks" />
          <CloseUp fighter={fighter} tight />
        </div>
      )}
      <div className="key-light" aria-hidden="true" />
      <div className="impact-art">
        <StageArt
          fighter={fighter}
          blue={blue}
          mode="arrival"
          perfect={perfect}
          small={small}
          delay={cutDelay}
          tempo={tempo}
        />
      </div>
      <div className="splash-caption">
        <div className="splash-seat">
          <b>{label(entry)}</b>
          <span>{entry.playerName}</span>
        </div>
        <strong data-long={fighter.name.length > 8}>{fighter.name}</strong>
        <span lang="en" className="splash-english" data-long={fighter.english.length > 13}>
          {fighter.english}
        </span>
        {perfect && (
          <b className="perfect-sign">
            <Star weight="fill" /> PERFECT
          </b>
        )}
      </div>
      {solo && (
        <div className="stage-number" aria-hidden="true">
          {fighter.number}
        </div>
      )}
    </article>
  );
}

function Act({
  entries,
  mode,
  onDone,
  duration,
  soundOn,
  previous,
  index,
  count,
  skip,
}: Scene & {
  index: number;
  count: number;
  skip: () => void;
}) {
  const tempo = duration < 240 ? 2.1 : duration > 500 ? 0.75 : 1;
  const tap = mode === 'tap';
  const reels = useMemo(() => entries.map((e) => reelFor(e, duration)), [entries, duration]);
  const surface = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const stop = useRef<HTMLButtonElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const lastTime = useRef(0);
  const input = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const hit = input.current !== null && perfectAt(input.current);
  const hasPerfectReplay = mode === 'replay' && entries.some((e) => previous.includes(e.playerId));
  const end = useRef(onDone);
  useLayoutEffect(() => {
    end.current = onDone;
  });
  const waiting = tap && !pressed;
  const land = () => {
    if (!waiting || input.current !== null) return;
    // Judge exactly the rail the player saw, even if the last frame was late.
    input.current = lastTime.current;
    setPressed(true);
    playSound('reroll', soundOn, 1.04);
    skipButton.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    (stop.current ?? skipButton.current)?.focus({ preventScroll: true });
    const scans = Array.from(surface.current!.querySelectorAll<HTMLElement>('.scan'), mountScan);
    let animation = 0,
      elapsed = 0,
      last = performance.now(),
      lastTick = -Infinity;
    let lockedAt: number | undefined, revealedAt: number | undefined;
    function loop(now: number) {
      if (document.hidden) return;
      elapsed += Math.min(90, Math.max(0, now - last));
      last = now;
      lastTime.current = elapsed;
      if (tap && input.current === null && marker.current) {
        marker.current.style.transform = 'translate3d(' + markerAt(elapsed) * 100 + '%,0,0)';
      } else if (lockedAt === undefined) {
        let locked = true;
        for (let i = 0; i < reels.length; i++) {
          const t = duration + stopDelay(i, reels.length, duration);
          const frame = frameAt(reels[i], elapsed, t, input.current ?? 0);
          const event = scans[i](frame);
          if (!frame.locked) locked = false;
          if (event === 'tick' && i === 0 && elapsed - lastTick > 58 && frame.remaining > 49) {
            lastTick = elapsed;
            playSound('tick', soundOn, 1 + 0.25 * (1 - frame.remaining / t));
          }
        }
        if (locked) {
          lockedAt = elapsed;
          playSound('lock', soundOn);
        }
      } else if (revealedAt === undefined && elapsed - lockedAt >= holdMs) {
        revealedAt = elapsed;
        setRevealed(true);
        if (entries.length < 4) playSound('cut', soundOn);
        playSound(
          'reveal',
          soundOn,
          1,
          entries.length === 1 ? entranceFor(entries[0].winner) : 'drive',
          cutDelay,
        );
        if (entries.length <= 3 && entries.some((e) => canAppeal(e.winner))) {
          playSound('select', soundOn, 0.8, 'drive', cutDelay + 135 + appealCue / tempo);
        }
        if ((input.current !== null && perfectAt(input.current)) || hasPerfectReplay)
          playSound('perfect', soundOn, 1, 'drive', cutDelay);
      } else if (revealedAt !== undefined && elapsed - revealedAt >= displayMs(duration)) {
        end.current(
          input.current !== null && perfectAt(input.current) ? [entries[0].playerId] : [],
        );
        return;
      }
      animation = requestAnimationFrame(loop);
    }
    function visibility() {
      cancelAnimationFrame(animation);
      if (document.hidden) {
        hush();
        return;
      }
      last = performance.now();
      animation = requestAnimationFrame(loop);
    }
    document.addEventListener('visibilitychange', visibility);
    animation = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animation);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [entries, reels, duration, soundOn, tap, hasPerfectReplay, tempo]);
  const active = entries[0];
  const n = entries.length;
  const rows = n > 3 ? Math.max(2, Math.ceil(n / 5)) : 1;
  const cols = Math.ceil(n / rows);
  const progress = tap && count > 1 ? index + 1 + ' / ' + count : '';
  return (
    <section
      className="draw-stage"
      data-mode={mode}
      data-revealed={revealed}
      data-waiting={waiting}
      data-players={n}
      data-blue={blueSide(active)}
      aria-label={
        mode === 'demo' ? '登場プレビュー' : mode === 'replay' ? '演出リプレイ' : '抽選中'
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          skip();
        }
      }}
    >
      <div className="backstage" aria-hidden="true">
        {revealed && (
          <div className="door-plane">
            <div className="loading-bay" />
            <div className="spill-light" />
            <div className="haze" />
          </div>
        )}
      </div>
      <header>
        <span className="draw-stage-title">
          {mode === 'demo'
            ? 'EXHIBITION'
            : mode === 'replay'
              ? 'REPLAY'
              : revealed
                ? 'FIGHTER LOCKED'
                : tap
                  ? 'TAP SELECT'
                  : 'FIGHTER SELECT'}
        </span>
        {progress && <b>{progress}</b>}
        <button ref={skipButton} className="cabinet-key" onClick={skip} aria-label="演出をスキップ">
          スキップ <FastForward weight="fill" />
        </button>
      </header>
      <div
        className="draw-field"
        data-many={n >= 4}
        style={
          { '--rows': rows, '--cols': cols, '--span': cols * rows - n + 1 } as React.CSSProperties
        }
      >
        <div className="scans" ref={surface} aria-hidden={revealed}>
          {entries.map((e, i) => (
            <Scan key={e.playerId} entry={e} reel={reels[i]} />
          ))}
        </div>
        {revealed && (
          <div className="splash" aria-live="polite">
            {entries.map((e) => (
              <Billboard
                key={e.playerId}
                entry={e}
                small={n > 3}
                solo={n === 1}
                tempo={tempo}
                perfect={tap ? hit : mode === 'replay' && previous.includes(e.playerId)}
              />
            ))}
          </div>
        )}
      </div>
      {tap && !revealed && (
        <div className="tap-deck">
          <div className="tap-info">
            <div
              className="strike-meter"
              style={{ '--target': targetWidth * 100 + '%' } as React.CSSProperties}
              aria-hidden="true"
            >
              <span />
              <div ref={marker}>
                <i />
              </div>
            </div>
            <small>
              {waiting ? '金色で止めると特別演出　確率は変わりません' : hit ? 'PERFECT' : '決定'}
            </small>
          </div>
          <button
            ref={stop}
            className="strike-button"
            disabled={!waiting}
            onClick={land}
            onPointerDown={(e) => {
              if (e.button === 0 && e.isPrimary) land();
            }}
            onKeyDown={(e) => {
              if (e.repeat) e.preventDefault();
            }}
            aria-label={active.playerName + 'のファイターを決定'}
          >
            <span className="strike-face">
              <Lightning weight="fill" />
              <b>タップで決定</b>
            </span>
          </button>
        </div>
      )}
      {mode === 'demo' && <span className="pass-hint">プレビュー・記録なし</span>}
      {revealed && progress && index + 1 < count && (
        <span className="pass-hint">
          次の人へ <CaretDoubleRight weight="bold" />
        </span>
      )}
    </section>
  );
}

export function DrawStage(props: Scene) {
  const [index, setIndex] = useState(0);
  const closed = useRef(false);
  const hits = useRef<string[]>([]);
  const { entries, mode, onDone } = props;
  const group = useMemo(
    () => (mode === 'tap' ? [entries[index]] : entries),
    [mode, entries, index],
  );
  useEffect(() => {
    // Decode the full-size art and the open bay while the faces are moving.
    const bay = new Image();
    bay.src = assetUrl('/assets/arena/tunnel.webp');
    void bay.decode?.().catch(() => {});
    for (const e of entries) {
      const img = new Image();
      img.src = assetUrl(fighterById[e.winner].imagePath);
      void img.decode?.().catch(() => {});
    }
  }, [entries]);
  function finish() {
    if (closed.current) return;
    closed.current = true;
    onDone(hits.current);
  }
  return (
    <Act
      key={index}
      {...props}
      entries={group}
      index={index}
      count={entries.length}
      skip={() => {
        hush();
        finish();
      }}
      onDone={(next) => {
        hits.current.push(...next);
        if (mode === 'tap' && index + 1 < entries.length) setIndex(index + 1);
        else finish();
      }}
    />
  );
}
