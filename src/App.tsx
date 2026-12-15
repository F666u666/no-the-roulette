import { assetUrl } from './data/assetUrl';
import { DrawStage } from './components/DrawStage';
import { eligibleIds } from './services/casting';
import { reelFor, type Entry } from './services/spin';
import { useEffect, useRef, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { useReducedMotion } from './hooks/useReducedMotion';
import { appendRound, getSpeed, speeds, preference, remember } from './services/session';
import type {
  AppData,
  Results as ResultMap,
  Screen,
  MatchOutcome,
  MatchBonus,
} from './models/types';
import { useStore } from './hooks/useStore';
import { createPlayer } from './data/defaults';
import { fighters } from './data/fighters';
import { drawAll, drawOne, LotteryCapacityError } from './services/lottery';
import {
  playSound,
  hush,
  musicOn,
  musicOff,
  duckMusic,
  handleAudioVisibility,
} from './services/audio';
import { registerPwa, activateUpdate } from './services/pwa';
import type { PwaStatus } from './services/pwa';
import { Dialog, DoneFlash } from './components/Primitives';
import { NameDialog } from './components/NameDialog';
import { Members } from './screens/Members';
import { AppealRoom } from './screens/AppealRoom';
import { canAppeal } from './services/appeals';
import { Results } from './screens/Results';
import { Settings } from './screens/Settings';
import { Detail } from './screens/Detail';
import { Editor } from './screens/Editor';
import { History } from './screens/History';
import { HistoryHome } from './screens/HistoryHome';
import { MatchRecordDialog } from './components/MatchRecord';
import { useGameDay } from './hooks/useGameDay';
import { setRecordOutcome, setRecordBonus, applyMatchToPlayers } from './services/drawHistory';
import {
  SharePlayerDialog,
  ReadPlayerLinkDialog,
  ImportPlayerDialog,
} from './components/PlayerSharing';
import { readPlayerHash, importPlayer } from './services/playerShare';
import type { SharedPlayer } from './services/playerShare';
type IncomingPlayer =
  { shared: SharedPlayer; error?: never } | { shared?: never; error: string } | null;
function incomingFromHash(): IncomingPlayer {
  try {
    const shared = readPlayerHash(location.hash);
    return shared ? { shared } : null;
  } catch (e) {
    return { error: e instanceof Error ? e.message : '共有リンクを確認してください' };
  }
}
function clearShareHash() {
  if (location.hash.startsWith('#player='))
    history.replaceState(null, '', location.pathname + location.search);
}
export default function App() {
  const [demo, setDemo] = useState(() => new URLSearchParams(location.search).get('appeal') ?? '');
  if (canAppeal(demo) && !location.hash.startsWith('#player='))
    return (
      <AppealRoom
        initial={demo}
        compare
        sound
        back={() => {
          const url = new URL(location.href);
          url.searchParams.delete('appeal');
          history.replaceState(null, '', url.toString());
          setDemo('');
        }}
      />
    );
  return <SavedApp />;
}
function SavedApp() {
  const store = useStore();
  if (store.loadError)
    return (
      <div className="boot">
        <span className="boot-mark">脳THEルーレット</span>
        <h1>データを開けませんでした</h1>
        <p>{store.loadError}</p>
        <button className="primary" onClick={() => location.reload()}>
          再試行
        </button>
      </div>
    );
  if (!store.data)
    return (
      <div className="boot arcade-boot" role="status">
        <img width="76" src={assetUrl('/assets/icons/icon-192.png')} alt="" />
        <b>脳THEルーレット</b>
        <p>読み込み中…</p>
      </div>
    );
  return (
    <Game
      data={store.data}
      update={store.update}
      saveError={store.saveError}
      retrySave={store.retrySave}
    />
  );
}
function Game({
  data,
  update,
  saveError,
  retrySave,
}: {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  saveError: string;
  retrySave: () => void;
}) {
  const [screen, setScreen] = useState<Screen>(() => {
    const draft =
      data.players.find((p) => p.id === data.editingPlayer) ||
      data.players.find((p) => !p.candidates.length);
    return draft ? { kind: 'editor', id: draft.id } : { kind: 'members' };
  });
  const [dark, setDark] = useState(() => preference('theme') !== 'light');
  const [speed, setSpeed] = useState(getSpeed);
  const [music, setMusic] = useState(false);
  const [manual, setManual] = useState(() => preference('tap') === 'on');
  const [fixed, setFixed] = useState<string[]>([]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        screen.kind === 'members' ||
          screen.kind === 'results' ||
          screen.kind === 'editor' ||
          screen.kind === 'settings' ||
          screen.kind === 'detail'
          ? '#09090d'
          : dark
            ? '#101015'
            : '#e5eef8',
      );
    remember('theme', dark ? 'dark' : 'light');
  }, [dark, screen.kind]);
  const [resultView, setResultView] = useState<{ board: boolean; id?: string }>({ board: false });
  const [results, setResults] = useState<ResultMap>({});
  const [resultRecordIds, setResultRecordIds] = useState<Record<string, string>>({});
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [historyOrigin, setHistoryOrigin] = useState<Screen>({ kind: 'history-list' });
  const openHistory = (id: string, origin: Screen) => {
    setHistoryOrigin(origin);
    setScreen({ kind: 'history', id });
  };
  const day = useGameDay();
  const recording = data.drawHistory.find((r) => r.id === recordingId);
  const changeOutcome = (id: string, outcome: MatchOutcome) => {
    const was = data.drawHistory.find((r) => r.id === id)?.outcome;
    playSound(!outcome || was === outcome ? 'select' : outcome, data.sound);
    update((d) => ({ ...d, drawHistory: setRecordOutcome(d.drawHistory, id, outcome) }));
  };
  const changeBonus = (id: string, bonus: MatchBonus) =>
    update((d) => ({ ...d, drawHistory: setRecordBonus(d.drawHistory, id, bonus) }));
  const [round, setRound] = useState(0);
  const [busy, setBusy] = useState(false);
  const reducedMotion = useReducedMotion();
  const [lastScene, setLastScene] = useState<Entry[]>([]);
  const [stage, setStage] = useState<'auto' | 'tap' | 'replay' | null>(null);
  const [perfects, setPerfects] = useState<string[]>([]);
  const locked = useRef(false);
  const canAnimate = Boolean(!reducedMotion && speeds[speed]);
  const finishStage = (stars: string[]) => {
    if (stage === 'tap') setPerfects((prev) => [...prev, ...stars]);
    setStage(null);
    locked.current = false;
    setBusy(false);
  };
  useEffect(() => {
    if (reducedMotion && stage) {
      hush();
      setStage(null);
      locked.current = false;
      setBusy(false);
    }
  }, [reducedMotion, stage]);
  useEffect(() => {
    document.addEventListener('visibilitychange', handleAudioVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleAudioVisibility);
      musicOff();
    };
  }, []);
  useEffect(() => {
    duckMusic(!!stage);
  }, [stage]);
  const replay = () => {
    if (!canAnimate || locked.current || !lastScene.length) return;
    locked.current = true;
    setBusy(true);
    hush();
    playSound('start', data.sound);
    setStage('replay');
  };
  const [done, setDone] = useState(false);
  const [modal, setModal] = useState<'add' | 'rename' | 'delete' | 'share' | 'read' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [incoming, setIncoming] = useState<IncomingPlayer>(incomingFromHash);
  const [pwa, setPwa] = useState<PwaStatus>({ offlineReady: false, update: null, error: false });
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => registerPwa(setPwa), []);
  useEffect(() => {
    const receive = () => setIncoming(incomingFromHash());
    window.addEventListener('hashchange', receive);
    return () => window.removeEventListener('hashchange', receive);
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>('#root>.app-shell');
    if (shell) shell.scrollTop = 0;
  }, [screen]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 6000);
    return () => clearTimeout(t);
  }, [error]);
  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  };
  const selected = data.players.filter((p) => data.selected.includes(p.id));
  const player = 'id' in screen ? data.players.find((p) => p.id === screen.id) : undefined;
  const toggleMusic = () => {
    setMusic(!music);
    if (music) {
      musicOff();
      return;
    }
    void musicOn().catch(() => {
      setMusic(false);
      setError('BGMを再生できませんでした');
    });
  };
  const sound = () => {
    if (data.sound) hush();
    else playSound('select', true);
    update((d) => ({ ...d, sound: !d.sound }));
  };
  const lock = (ms: number) => {
    locked.current = true;
    setBusy(true);
    later(() => {
      locked.current = false;
      setBusy(false);
    }, ms);
  };
  const start = (kind: 'draw' | 'reroll' = 'draw', only?: string) => {
    if (locked.current) return;
    const active =
      kind === 'draw'
        ? selected
        : selected.filter((p) => !fixed.includes(p.id) && (!only || p.id === only));
    if (!active.length) return;
    const lead = active[0];
    let next: ResultMap | null;
    try {
      if (only) {
        const id = drawOne(lead, data.excludePrevious);
        next = id ? { [lead.id]: id } : null;
      } else next = drawAll(active, data.excludePrevious);
    } catch (e) {
      if (!(e instanceof LotteryCapacityError)) throw e;
      setError(e.message);
      return;
    }
    if (!next) {
      setError(
        active.length === 1
          ? '抽選できる候補がありません。候補を増やすか前回除外をOFFにしてください。'
          : '重複なしで割り当てられません。候補を増やすか前回除外をOFFにしてください。',
      );
      return;
    }
    const fresh = kind === 'draw';
    const { next: updated, ids } = appendRound(data, active, next, kind, Date.now());
    if (fresh) {
      setFixed([]);
      setResultView({ board: active.length >= 3 });
    } else if (only) {
      setResultView({ board: false, id: only });
    }
    setResultRecordIds(fresh ? ids : { ...resultRecordIds, ...ids });
    setResults(fresh ? next : { ...results, ...next });
    const winners = next;
    const scene = active.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      seat: selected.findIndex((s) => s.id === p.id) + 1,
      winner: winners[p.id],
      candidates: eligibleIds(p, data.excludePrevious),
    }));
    setPerfects((prev) => (fresh ? [] : prev.filter((id) => !Object.hasOwn(winners, id))));
    // Freeze the actual portrait order for a replay. Never persist presentation data.
    setLastScene(scene.map((entry) => ({ ...entry, reel: reelFor(entry, speeds[speed]) })));
    hush();
    if (canAnimate) {
      playSound(fresh ? 'start' : 'reroll', data.sound);
      locked.current = true;
      setBusy(true);
      setStage(manual ? 'tap' : 'auto');
    } else {
      playSound('select', data.sound);
      lock(0);
    }
    if (!only) setRound((r) => r + 1);
    update(() => updated);
    if (fresh) setScreen({ kind: 'results' });
  };
  const [optionPlayer, setOptionPlayer] = useState('');
  const [memberFocus, setMemberFocus] = useState('');
  const quickEdit = useRef<'members' | 'detail' | 'settings'>('detail');
  const edit = (id: string, quick: typeof quickEdit.current = 'detail') => {
    quickEdit.current = quick;
    update((d) => ({ ...d, editingPlayer: id }));
    setScreen({ kind: 'editor', id });
  };
  const finish = () => {
    if (!player?.candidates.length || locked.current) return;
    playSound('select', data.sound);
    setDone(true);
    lock(180);
    update((d) => ({ ...d, editingPlayer: null }));
    later(() => {
      setDone(false);
      setScreen(
        quickEdit.current === 'detail'
          ? { kind: 'detail', id: player.id }
          : { kind: quickEdit.current },
      );
      quickEdit.current = 'detail';
    }, 180);
  };
  return (
    <div
      className={`app-shell screen-${stage ? 'stage' : screen.kind} ${screen.kind === 'editor' ? 'wide' : ''}`}
    >
      {screen.kind === 'members' && (
        <Members
          initialFocus={memberFocus}
          onFocusPlayer={setMemberFocus}
          edit={(id) => edit(id, 'members')}
          canAnimate={canAnimate}
          duration={speeds[speed]}
          manual={manual}
          setManual={(on) => {
            remember('tap', on ? 'on' : 'off');
            playSound('select', data.sound);
            setManual(on);
          }}
          selectAll={() =>
            update((d) => ({
              ...d,
              selected: d.selected.length === d.players.length ? [] : d.players.map((p) => p.id),
            }))
          }
          data={data}
          busy={busy}
          toggle={(id) => {
            playSound('select', data.sound);
            update((d) => ({
              ...d,
              selected: d.selected.includes(id)
                ? d.selected.filter((x) => x !== id)
                : [...d.selected, id],
            }));
          }}
          settings={() => setScreen({ kind: 'settings' })}
          history={() => setScreen({ kind: 'history-list' })}
          exclude={() => {
            playSound('select', data.sound);
            update((d) => ({ ...d, excludePrevious: !d.excludePrevious }));
          }}
          sound={sound}
          music={music}
          toggleMusic={toggleMusic}
          start={() => start()}
        />
      )}
      {screen.kind === 'results' && !stage && (
        <Results
          view={resultView}
          changeView={setResultView}
          players={selected}
          results={results}
          round={round}
          records={data.drawHistory}
          recordIds={resultRecordIds}
          day={day}
          changeOutcome={changeOutcome}
          record={setRecordingId}
          openHistory={(id) => openHistory(id, { kind: 'results' })}
          excludePrevious={data.excludePrevious}
          busy={busy}
          replay={canAnimate && lastScene.length ? replay : undefined}
          perfects={perfects}
          sound={data.sound}
          reroll={(id) => start('reroll', id)}
          fixed={fixed}
          pin={(id) =>
            setFixed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
          again={() => start('reroll')}
          back={() => {
            if (!locked.current) setScreen({ kind: 'members' });
          }}
        />
      )}
      {screen.kind === 'settings' && (
        <Settings
          edit={(id) => edit(id, 'settings')}
          focusId={optionPlayer}
          focusPlayer={setOptionPlayer}
          dark={dark}
          theme={() => setDark(!dark)}
          speed={speed}
          setSpeed={(value) => {
            remember('speed', value);
            setSpeed(value);
          }}
          restore={(value) => {
            update(() => value);
            setResults({});
            setResultRecordIds({});
            setFixed([]);
            setRound(0);
            setLastScene([]);
            setPerfects([]);
            setScreen(
              value.editingPlayer
                ? { kind: 'editor', id: value.editingPlayer }
                : { kind: 'members' },
            );
            setNotice('バックアップを読み込みました');
            later(() => setNotice(''), 2300);
          }}
          data={data}
          back={() => setScreen({ kind: 'members' })}
          add={() => setModal('add')}
          detail={(id) => setScreen({ kind: 'detail', id })}
          sound={sound}
          music={music}
          toggleMusic={toggleMusic}
          readLink={() => setModal('read')}
          pwa={pwa}
          update={() => {
            if (pwa.update && !saveError) activateUpdate(pwa.update);
          }}
        />
      )}
      {screen.kind === 'detail' && player && (
        <Detail
          index={data.players.indexOf(player)}
          player={player}
          back={() => setScreen({ kind: 'settings' })}
          rename={() => setModal('rename')}
          edit={() => edit(player.id)}
          remove={() => setModal('delete')}
          share={() => setModal('share')}
          history={() => openHistory(player.id, { kind: 'detail', id: player.id })}
        />
      )}
      {screen.kind === 'history' && player && (
        <History
          excludePrevious={data.excludePrevious}
          player={player}
          records={data.drawHistory}
          day={day}
          back={() => setScreen(historyOrigin)}
          record={setRecordingId}
        />
      )}
      {screen.kind === 'history-list' && (
        <HistoryHome
          players={data.players}
          records={data.drawHistory}
          day={day}
          back={() => setScreen({ kind: 'members' })}
          open={(id) => openHistory(id, { kind: 'history-list' })}
        />
      )}
      {recording && (
        <MatchRecordDialog
          key={recording.id}
          record={recording}
          change={changeOutcome}
          changeBonus={changeBonus}
          teammates={data.drawHistory.filter(
            (r) =>
              r.id !== recording.id &&
              !(
                Object.values(resultRecordIds).includes(recording.id) && fixed.includes(r.playerId)
              ) &&
              r.playerId !== recording.playerId &&
              (Object.values(resultRecordIds).includes(recording.id)
                ? Object.values(resultRecordIds).includes(r.id)
                : r.at === recording.at && r.kind === 'draw'),
          )}
          applyTeam={(sourceId, targetIds) =>
            update((d) => ({
              ...d,
              drawHistory: applyMatchToPlayers(d.drawHistory, sourceId, targetIds),
            }))
          }
          close={() => setRecordingId(null)}
        />
      )}
      {screen.kind === 'editor' && player && (
        <Editor
          player={player}
          busy={busy}
          done={finish}
          selectAll={(selected) => {
            if (locked.current) return;
            playSound('select', data.sound);
            update((d) => ({
              ...d,
              players: d.players.map((p) =>
                p.id === player.id
                  ? { ...p, candidates: selected ? fighters.map((f) => f.id) : [] }
                  : p,
              ),
            }));
          }}
          toggle={(id) => {
            playSound('select', data.sound);
            update((d) => ({
              ...d,
              players: d.players.map((p) =>
                p.id === player.id
                  ? {
                      ...p,
                      candidates: p.candidates.includes(id)
                        ? p.candidates.filter((x) => x !== id)
                        : [...p.candidates, id],
                    }
                  : p,
              ),
            }));
          }}
        />
      )}
      {modal === 'share' && player && (
        <SharePlayerDialog player={player} close={() => setModal(null)} />
      )}
      {modal === 'read' && (
        <ReadPlayerLinkDialog
          close={() => setModal(null)}
          preview={(shared) => {
            setModal(null);
            setIncoming({ shared });
          }}
        />
      )}
      {incoming?.shared && (
        <ImportPlayerDialog
          shared={incoming.shared}
          players={data.players}
          close={() => {
            setIncoming(null);
            clearShareHash();
          }}
          apply={(targetId) => {
            try {
              let playerId = '';
              update((d) => {
                const result = importPlayer(d, incoming.shared, targetId);
                playerId = result.playerId;
                return result.data;
              });
              setIncoming(null);
              clearShareHash();
              setScreen({ kind: 'detail', id: playerId });
              setNotice('本人分のデータを読み込みました');
              later(() => setNotice(''), 2500);
            } catch (e) {
              setError(e instanceof Error ? e.message : '読み込めませんでした');
            }
          }}
        />
      )}
      {incoming?.error && (
        <Dialog
          title="共有リンクを確認してください"
          onClose={() => {
            setIncoming(null);
            clearShareHash();
          }}
        >
          <p>{incoming.error}</p>
          <button
            className="primary share-error-close"
            onClick={() => {
              setIncoming(null);
              clearShareHash();
            }}
          >
            閉じる
          </button>
        </Dialog>
      )}
      {modal === 'add' && (
        <NameDialog
          onClose={() => setModal(null)}
          onSubmit={(name) => {
            const p = createPlayer(name);
            update((d) => ({ ...d, players: [...d.players, p], editingPlayer: p.id }));
            setModal(null);
            setScreen({ kind: 'editor', id: p.id });
          }}
        />
      )}
      {modal === 'rename' && player && (
        <NameDialog
          initial={player.name}
          onClose={() => setModal(null)}
          onSubmit={(name) => {
            update((d) => ({
              ...d,
              players: d.players.map((p) => (p.id === player.id ? { ...p, name } : p)),
            }));
            setModal(null);
          }}
        />
      )}
      {modal === 'delete' && player && (
        <Dialog title="プレイヤーを削除？" onClose={() => setModal(null)}>
          <p>「{player.name}」の設定と抽選・勝敗記録を削除します。この操作は取り消せません。</p>
          <div className="dialog-actions">
            <button className="secondary" onClick={() => setModal(null)}>
              キャンセル
            </button>
            <button
              className="danger"
              onClick={() => {
                update((d) => ({
                  ...d,
                  players: d.players.filter((p) => p.id !== player.id),
                  drawHistory: d.drawHistory.filter((r) => r.playerId !== player.id),
                  selected: d.selected.filter((id) => id !== player.id),
                  editingPlayer: d.editingPlayer === player.id ? null : d.editingPlayer,
                }));
                setModal(null);
                setScreen({ kind: 'settings' });
              }}
            >
              削除
            </button>
          </div>
        </Dialog>
      )}
      {stage && (
        <DrawStage
          entries={lastScene}
          mode={stage}
          previous={perfects}
          duration={speeds[speed]}
          soundOn={data.sound}
          onDone={finishStage}
        />
      )}
      {done && <DoneFlash />}
      {notice && (
        <div className="share-success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="toast" role="alert">
          <span>{error}</span>
          <button aria-label="閉じる" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}
      {saveError && (
        <div className="save-error" role="alert">
          <span>{saveError}</span>
          <button onClick={retrySave}>再試行</button>
        </div>
      )}
    </div>
  );
}
