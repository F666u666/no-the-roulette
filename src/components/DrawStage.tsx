import { SoloReel, mountReel } from './SoloReel';
import { memo, useRef, useState, useMemo, useEffect, useLayoutEffect } from 'react';
import { FastForward, CaretDoubleRight } from '@phosphor-icons/react';
import { FighterArt } from './Art';
import { IllustratedCut } from './IllustratedCut';
import { preloadCut } from '../services/cutAssets';
import { trainer, partners, aegis, aegisForms } from '../data/slots';
import { isPainted, cutCue } from '../services/cutIn';
import { StageArt } from './StageArt';
import { sceneStyle, stageFor, stagePath } from '../services/backdrop';
import { soundFor } from '../services/casting';
import { canAppeal, appealCue } from '../services/appeals';
import { CloseUp } from './CloseUp';
import { assetUrl } from '../data/assetUrl';
import { fighterById } from '../data/lineup';
import { playSound, hush } from '../services/audio';
import {
  sequence,
  frameAt,
  holdMs,
  reelFor,
  stopDelay,
  type Entry,
  type Reel,
} from '../services/spin';

type Scene = {
  entries: Entry[];
  duration: number;
  soundOn: boolean;
  mode: 'auto' | 'sequence' | 'replay' | 'demo';
  replayInOrder?: boolean;
  onDone: () => void;
};

const label = (entry: Entry) => (entry.seat ? entry.seat + 'P' : 'DEMO');
const blueSide = (entry: Entry) => entry.seat > 0 && entry.seat % 2 === 0;

// Fit the entire roster in one seat, even during a simultaneous draw.
function scanGrid(n: number) {
  const wide = n <= 7 ? n : Math.ceil(n / Math.round(Math.sqrt(n / 2.25)));
  const narrow = n <= 5 ? n : n <= 12 ? Math.ceil(n / 2) : Math.ceil(Math.sqrt(n * 1.32));
  return {
    '--wide-cols': wide,
    '--wide-rows': Math.ceil(n / wide),
    '--narrow-cols': narrow,
    '--narrow-rows': Math.ceil(n / narrow),
  } as React.CSSProperties;
}

const Scan = memo(function Scan({ reel, entry }: { reel: Reel; entry: Entry }) {
  const portraits = entry.registered ?? entry.candidates;
  const path = new Map(reel.slots.map((id, i) => [id, i]));
  return (
    <div className="scan" data-blue={blueSide(entry)}>
      <div className="scan-head">
        <div className="roll-name">
          <b>{label(entry)}</b>
          <span>{entry.playerName}</span>
        </div>
        <span className="scan-count">対象 {reel.slots.length}体</span>
      </div>
      <div className="scan-track" aria-hidden="true" style={scanGrid(portraits.length)}>
        {portraits.map((id) => {
          const step = path.get(id);
          return (
            <div
              key={id}
              data-step={step}
              className={step === undefined ? 'scan-held' : 'scan-cell'}
            >
              <FighterArt portrait fighter={fighterById[id]} />
              {step === undefined && <span className="previous-mark">前回</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
});

// Class updates only at a portrait crossing. All players share one clock.
function mountScan(el: HTMLElement) {
  // DOM order follows the selection screen. A previous fighter has no step.
  const cells: HTMLElement[] = [];
  el.querySelectorAll<HTMLElement>('.scan-cell').forEach((cell) => {
    cells[Number(cell.dataset.step)] = cell;
  });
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
  small,
  solo,
  tempo,
  cutDelay,
}: {
  entry: Entry;
  small: boolean;
  solo: boolean;
  tempo: number;
  cutDelay: number;
}) {
  const fighter = fighterById[entry.winner];
  const blue = blueSide(entry);
  const painted = isPainted(fighter.id) && !small;

  return (
    <article
      className="billboard"
      data-blue={blue}
      data-fighter={entry.winner}
      data-scene={stageFor(fighter.id)}
      style={sceneStyle(fighter.id)}
      data-paint={painted ? fighter.id : undefined}
    >
      <div className="intro-cut" aria-hidden="true">
        <div className="intro-streaks" />
        <CloseUp fighter={fighter} tight />
        <i className="iris-glint" />
      </div>
      {painted && isPainted(fighter.id) ? (
        <div className="paint-shot">
          <IllustratedCut
            id={fighter.id}
            format={solo ? 'story' : 'panel'}
            speed={tempo}
            delay={cutDelay}
          />
        </div>
      ) : (
        <>
          <div aria-hidden="true" className="ink-setting" />
          <div className="key-light" aria-hidden="true" />
          <div className="impact-art">
            <StageArt
              fighter={fighter}
              blue={blue}
              mode="arrival"
              small={small}
              delay={cutDelay}
              tempo={tempo}
            />
          </div>
        </>
      )}
      <div className="splash-caption">
        <div className="splash-seat">
          <b>{label(entry)}</b>
          <span>{entry.playerName}</span>
        </div>
        <strong data-long={fighter.name.length > 8}>{fighter.name}</strong>
        <span
          lang="en"
          className="splash-english"
          style={
            {
              '--name-size': Math.min(19.8, 87 / fighter.english.length) + 'cqw',
            } as React.CSSProperties
          }
          data-long={fighter.english.length > 13}
        >
          {fighter.english}
        </span>
      </div>
    </article>
  );
}

function Act({
  entries,
  mode,
  onDone,
  duration,
  soundOn,
  index,
  count,
  skip,
}: Scene & {
  index: number;
  count: number;
  skip: () => void;
}) {
  const { tempo, scan: standardScan, contact, iris, display } = sequence(duration);
  const solo =
    entries.length === 1 &&
    count === 1 &&
    entries[0].candidates.length > 2 &&
    mode !== 'demo' &&
    duration >= 240;
  const scan = solo ? (duration > 500 ? 2450 : 1570) : standardScan;
  const reels = useMemo(() => entries.map((e) => reelFor(e)), [entries]);
  const surface = useRef<HTMLDivElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const [revealed, setRevealed] = useState(false);
  const end = useRef(onDone);
  useLayoutEffect(() => {
    end.current = onDone;
  });
  useLayoutEffect(() => {
    skipButton.current?.focus({ preventScroll: true });
    const wheel = solo ? mountReel(surface.current!) : undefined;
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
      if (lockedAt === undefined) {
        let locked = true;
        for (let i = 0; i < reels.length; i++) {
          const t = scan + stopDelay(i, reels.length, scan);
          const frame = frameAt(reels[i], elapsed, t);
          const event = wheel ? wheel(elapsed, t) : scans[i](frame);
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
      } else if (revealedAt === undefined && elapsed - lockedAt >= (solo ? 230 : holdMs)) {
        revealedAt = elapsed;
        setRevealed(true);
        const paintedOnly = entries.length < 4 && entries.every((e) => isPainted(e.winner));
        const impactDelay = contact + (paintedOnly ? cutCue / tempo : 0);
        playSound('cut', soundOn, Math.min(tempo, 1.25));
        playSound(
          'reveal',
          soundOn,
          1,
          entries.length === 1 ? soundFor(entries[0].winner) : 'drive',
          impactDelay,
        );
        if (
          entries.length <= 3 &&
          entries.some((e) => canAppeal(e.winner) && !isPainted(e.winner))
        ) {
          playSound('select', soundOn, 0.8, 'drive', contact + 135 + appealCue / tempo);
        }
      } else if (revealedAt !== undefined && elapsed - revealedAt >= display) {
        end.current();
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
  }, [entries, reels, solo, scan, contact, display, soundOn, tempo]);
  const active = entries[0];
  const n = entries.length;
  const rows = n > 3 ? Math.max(2, Math.ceil(n / 5)) : 1;
  const cols = Math.ceil(n / rows);
  const progress = n === 1 && count > 1 ? index + 1 + ' / ' + count : '';
  return (
    <section
      className="draw-stage"
      data-mode={mode}
      data-revealed={revealed}
      style={
        {
          '--cue-speed': tempo,
          '--iris-time': iris + 'ms',
          '--contact': contact + 'ms',
        } as React.CSSProperties
      }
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
          {solo ? (
            <SoloReel entry={active} reel={reels[0]} />
          ) : (
            entries.map((e, i) => <Scan key={e.playerId} entry={e} reel={reels[i]} />)
          )}
        </div>
        {revealed && (
          <div className="splash" aria-live="polite">
            {entries.map((e) => (
              <Billboard
                key={e.playerId}
                entry={e}
                small={n > 3}
                solo={n === 1}
                cutDelay={contact}
                tempo={tempo}
              />
            ))}
          </div>
        )}
      </div>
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
  const { entries, mode, onDone } = props;
  const inOrder = mode === 'sequence' || (mode === 'replay' && !!props.replayInOrder);
  const group = useMemo(() => (inOrder ? [entries[index]] : entries), [inOrder, entries, index]);
  useEffect(() => {
    // Decode the full-size art and the open bay while the faces are moving.
    const bay = new Image();
    bay.src = assetUrl('/assets/arena/tunnel.webp');
    void bay.decode?.().catch(() => {});
    for (const e of entries) {
      if ((inOrder || entries.length < 4) && isPainted(e.winner)) preloadCut(e.winner);
      const environment = new Image();
      environment.src = assetUrl(stagePath(e.winner));
      void environment.decode?.().catch(() => {});
      const sources =
        e.winner === trainer ? partners : e.winner === aegis ? aegisForms : [e.winner];
      for (const id of sources) {
        const img = new Image();
        img.src = assetUrl(fighterById[id].imagePath);
        void img.decode?.().catch(() => {});
      }
    }
  }, [entries, inOrder]);
  function finish() {
    if (closed.current) return;
    closed.current = true;
    onDone();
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
      onDone={() => {
        if (inOrder && index + 1 < entries.length) setIndex(index + 1);
        else finish();
      }}
    />
  );
}
