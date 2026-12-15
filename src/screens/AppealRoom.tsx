import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowsOutLineHorizontal,
  ArrowCounterClockwise,
  Check,
  Play,
} from '@phosphor-icons/react';
import { FighterArt } from '../components/Art';
import { IllustratedCut } from '../components/IllustratedCut';
import { soundFor } from '../services/casting';
import { isPainted, cutCue } from '../services/cutIn';
import { AppealArt } from '../components/AppealArt';
import { fighterById } from '../data/fighters';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { appealCue, appealIds, poses, type Performer } from '../services/appeals';
import { playSound, hush } from '../services/audio';

type Props = { initial: Performer; back: () => void; sound: boolean; compare?: boolean };

// Isolated rehearsal. No player data, selection or result management lives here.
export function AppealRoom({ initial, back, sound, compare = false }: Props) {
  const [id, setId] = useState<Performer>(initial);
  const [split, showBoth] = useState(compare);
  const [slow, setSlow] = useState(false);
  const [take, setTake] = useState(0);
  const [cycle, setCycle] = useState(true);
  const [freeze, scrub] = useState<number>();
  const reduced = useReducedMotion();
  const clock = useRef<HTMLInputElement>(null);
  const goBack = useRef<HTMLButtonElement>(null);
  const selected = fighterById[id];
  const painted = isPainted(id);
  const speed = slow ? 0.5 : 1;
  useEffect(() => {
    goBack.current?.focus({ preventScroll: true });
    return () => hush();
  }, []);
  const restart = (repeat: boolean = cycle) => {
    scrub(undefined);
    setTake((n) => n + 1);
    setCycle(repeat);
  };
  const select = (next: Performer) => {
    hush();
    playSound('select', sound);
    setId(next);
    restart();
  };
  const replay = () => {
    hush();
    playSound('cut', sound, 1.06);
    playSound('reveal', sound, 1, soundFor(id), (painted ? cutCue : appealCue) / speed);
    restart(false);
  };
  return (
    <section
      className="showcase"
      data-pair={split}
      data-paint={painted ? id : undefined}
      aria-label="アピールプレビュー"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          back();
        }
      }}
    >
      <header>
        <button ref={goBack} className="showcase-back" onClick={back} aria-label="戻る">
          <ArrowLeft weight="bold" />
        </button>
        <h1>APPEAL</h1>
        <strong>{selected.name}</strong>
        <button
          className="pair-key"
          aria-pressed={split}
          onClick={() => {
            showBoth(!split);
            playSound('select', sound);
          }}
        >
          <ArrowsOutLineHorizontal weight="bold" />
          比較
        </button>
        {!reduced && (
          <button
            aria-label="スロー再生"
            aria-pressed={slow}
            onClick={() => {
              setSlow(!slow);
              restart();
            }}
          >
            0.5×
          </button>
        )}
      </header>
      <div className="showcase-stage">
        {split && (
          <div className="reference-art">
            <span>立ち絵</span>
            <div className="showcase-body">
              <FighterArt fighter={selected} />
            </div>
          </div>
        )}
        <div className="animated-art">
          {split && <span>アピール</span>}
          {painted ? (
            <IllustratedCut
              key={id + '-' + take + '-' + split}
              id={id}
              format={split ? 'panel' : 'story'}
              mode={cycle ? 'loop' : 'play'}
              speed={speed}
              time={freeze}
              meter={clock}
            />
          ) : (
            <div className="showcase-body">
              <AppealArt
                key={id + '-' + take + '-' + split}
                fighter={selected}
                mode={cycle ? 'audition' : 'compare'}
                speed={speed}
                time={freeze}
                meter={clock}
              />
            </div>
          )}
        </div>
        {!split && !painted && (
          <div className="showcase-billing" key={id}>
            <small>NO. {selected.number}</small>
            <strong>{poses[id]}</strong>
            <i>{selected.english}</i>
          </div>
        )}
      </div>
      <footer>
        {reduced ? (
          <p>端末の「視差効果を減らす」が有効です</p>
        ) : (
          <input
            type="range"
            min="0"
            max={painted ? 1180 : 1190}
            step="1"
            ref={clock}
            aria-label="アピールのコマ送り"
            defaultValue="0"
            onInput={(e) => {
              hush();
              scrub(Number(e.currentTarget.value));
            }}
          />
        )}
        <nav aria-label="アピール対応ファイター">
          {appealIds.map((key) => (
            <button
              key={key}
              aria-label={fighterById[key].name}
              aria-pressed={key === id}
              onClick={() => select(key)}
            >
              <FighterArt fighter={fighterById[key]} portrait />
              <span>{fighterById[key].name}</span>
            </button>
          ))}
        </nav>
        {!reduced && (
          <>
            <button
              className="repeat-key"
              aria-label="リピート再生"
              aria-pressed={cycle && freeze === undefined}
              onClick={() => restart(!cycle || freeze !== undefined)}
            >
              <ArrowCounterClockwise weight="bold" />
              {cycle && freeze === undefined && <Check weight="bold" />}
            </button>
            <button className="perform-key" onClick={replay}>
              <Play weight="fill" />
              アピール
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
