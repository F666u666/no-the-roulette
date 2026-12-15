import type { Entrance } from './casting';
import { assets } from '../data/assets';
import { assetUrl } from '../data/assetUrl';

export type Sound = keyof typeof assets.sounds;
const levels: Record<Sound, number> = {
  select: 0.48,
  start: 0.52,
  reroll: 0.43,
  tick: 0.29,
  lock: 0.54,
  cut: 0.45,
  reveal: 0.65,
  rush: 0.65,
  drop: 0.64,
  rise: 0.64,
  focus: 0.64,
  prism: 0.65,
  win: 0.58,
  loss: 0.47,
};
let context: AudioContext | undefined;
let generation = 0;
const playing = new Set<AudioBufferSourceNode>();
const buffers = new Map<Sound, AudioBuffer>();
const pending = new Map<Sound, Promise<AudioBuffer>>();

function load(key: Sound, ctx: AudioContext) {
  let task = pending.get(key);
  if (!task) {
    task = fetch(assetUrl(assets.sounds[key]))
      .then((r) => {
        if (!r.ok) throw new Error('audio');
        return r.arrayBuffer();
      })
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => {
        buffers.set(key, b);
        return b;
      })
      .catch((e) => {
        pending.delete(key);
        throw e;
      });
    pending.set(key, task);
  }
  return task;
}

// Unlock iOS audio during the tap, before the frame loop or any network activity.
export function primeSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const C =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    const ctx = (context ??= new C());
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    for (const key of Object.keys(assets.sounds) as Sound[]) {
      if (!pending.has(key)) void load(key, ctx).catch(() => {});
    }
    return ctx;
  } catch {
    // Muted or unsupported environments must never block the lottery.
  }
}

export function hush() {
  generation++;
  for (const source of playing) {
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
  }
  playing.clear();
}

export function playSound(
  event: Sound,
  enabled: boolean,
  rate = 1,
  entrance: Entrance | 'focus' | 'prism' = 'drive',
  delayMs = 0,
) {
  const key: Sound = event === 'reveal' && entrance !== 'drive' ? entrance : event;
  if (!enabled || document.hidden) return;
  const ctx = key === 'tick' ? context : primeSound(true);
  if (!ctx) return;
  const start = performance.now();
  const ticket = generation;
  const play = (buffer: AudioBuffer) => {
    // Slow decoding should never produce a backlog of clicks after the reveal.
    if (
      ticket !== generation ||
      document.hidden ||
      performance.now() - start > (key === 'tick' || key === 'lock' || key === 'cut' ? 45 : 240)
    )
      return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const gain = ctx.createGain();
      gain.gain.value = levels[key];
      source.connect(gain).connect(ctx.destination);
      playing.add(source);
      source.onended = () => {
        playing.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      if (delayMs > 0)
        source.start(ctx.currentTime + Math.max(0, delayMs - (performance.now() - start)) * 0.001);
      else source.start();
    } catch {
      /* Audio interruption: leave the visual sequence running. */
    }
  };
  const cached = buffers.get(key);
  if (cached) play(cached);
  else
    void load(key, ctx)
      .then(play)
      .catch(() => {});
}

let song: Promise<AudioBuffer> | undefined;
let music: { source: AudioBufferSourceNode; volume: GainNode } | undefined;
let requestId = 0;
let underScore = false;

// The optional soundtrack is session-only and always starts on an explicit tap.
// A later mute/dispose supersedes an in-flight fetch or decode.
export async function musicOn() {
  const ticket = ++requestId;
  const ctx = primeSound(true);
  if (!ctx) throw new Error('BGM unavailable');
  song ??= fetch(assetUrl('/assets/arena/orbit.mp3'))
    .then((r) => {
      if (!r.ok) throw new Error('music');
      return r.arrayBuffer();
    })
    .then((b) => ctx.decodeAudioData(b))
    .catch((e) => {
      song = undefined;
      throw e;
    });
  const buffer = await song;
  if (ticket !== requestId || music) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const volume = ctx.createGain();
  volume.gain.value = 0;
  source.connect(volume).connect(ctx.destination);
  source.start();
  music = { source, volume };
  duckMusic(underScore);
}
export function duckMusic(active: boolean) {
  underScore = active;
  if (!context || !music) return;
  const level = music.volume.gain;
  level.cancelScheduledValues(context.currentTime);
  level.setTargetAtTime(
    document.hidden ? 0 : active ? 0.052 : 0.145,
    context.currentTime,
    active ? 0.035 : 0.18,
  );
}
export function musicOff() {
  requestId++;
  const old = music;
  music = undefined;
  if (!context || !old) return;
  const now = context.currentTime;
  old.volume.gain.cancelScheduledValues(now);
  old.volume.gain.setTargetAtTime(0, now, 0.02);
  old.source.stop(now + 0.12);
  old.source.onended = () => {
    old.source.disconnect();
    old.volume.disconnect();
  };
}
export function handleAudioVisibility() {
  if (document.hidden) {
    hush();
    if (context) void context.suspend().catch(() => {});
  } else if (context) {
    void context.resume().catch(() => {});
  }
  duckMusic(underScore);
}
