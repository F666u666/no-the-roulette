import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { assets } from '../src/data/assets';

const sources: ReturnType<typeof createSource>[] = [];
const gains: ReturnType<typeof createGain>[] = [];
function createSource() {
  return {
    loop: false,
    playbackRate: { value: 1 },
    connect: vi.fn((node) => node),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    onended: () => {},
  };
}
function createGain() {
  return {
    gain: { value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}
const resume = vi.fn(async () => {});
const suspend = vi.fn(async () => {});
const fetchFile = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
const decode = vi.fn(async () => ({ length: 8 }));
let time = 0;
let sound: typeof import('../src/services/audio');
const visibility = { hidden: false };

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  sources.length = gains.length = 0;
  visibility.hidden = false;
  time = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => time);
  vi.stubGlobal('document', visibility);
  vi.stubGlobal('fetch', fetchFile);
  vi.stubGlobal('window', {
    AudioContext: class {
      state = 'running';
      currentTime = 1;
      suspend = suspend;
      resume = resume;
      decodeAudioData = decode;
      createGain() {
        const node = createGain();
        gains.push(node);
        return node;
      }
      createBufferSource() {
        const node = createSource();
        sources.push(node);
        return node;
      }
    },
  });
  sound = await import('../src/services/audio');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

test('muted and hidden events stay silent; in-flight decodes cannot undo mute', async () => {
  sound.playSound('select', false);
  visibility.hidden = true;
  sound.playSound('lock', true);
  expect(fetchFile).not.toHaveBeenCalled();
  visibility.hidden = false;
  sound.playSound('select', true);
  sound.hush();
  await flush();
  expect(sources).toHaveLength(0);
  sound.playSound('reveal', true);
  sound.playSound('tick', true, 1.25);
  expect(fetchFile).toHaveBeenCalledTimes(Object.keys(assets.sounds).length);
  expect(sources.map((s) => s.playbackRate.value)).toEqual([1, 1.25]);
  sources[0].onended();
  sound.hush();
  expect(sources[0].stop).not.toHaveBeenCalled();
  expect(sources[1].stop).toHaveBeenCalledOnce();
});

test('slow starts and late clicks are discarded and unavailable audio does not block a draw', async () => {
  sound.playSound('start', true);
  sound.playSound('tick', true);
  time = 315;
  await flush();
  expect(sources).toHaveLength(0);
  vi.resetModules();
  vi.stubGlobal('window', {});
  const unsupported = await import('../src/services/audio');
  expect(() => unsupported.playSound('reveal', true)).not.toThrow();
  await expect(unsupported.musicOn()).rejects.toThrow();
});

test('music only starts on request, ducks for spins, and pauses when the app is hidden', async () => {
  const pending = sound.musicOn();
  sound.musicOff();
  await pending;
  expect(sources).toHaveLength(0);
  await sound.musicOn();
  expect(sources[0].loop).toBe(true);
  expect(sources[0].start).toHaveBeenCalledOnce();
  const volume = gains[0].gain.setTargetAtTime;
  const normal = volume.mock.calls[0][0];
  sound.duckMusic(true);
  expect(volume.mock.calls.at(-1)![0]).toBeLessThan(normal);
  sound.playSound('lock', true);
  visibility.hidden = true;
  sound.handleAudioVisibility();
  expect(sources[1].stop).toHaveBeenCalledOnce();
  expect(volume.mock.calls.at(-1)![0]).toBe(0);
  expect(suspend).toHaveBeenCalledOnce();
  visibility.hidden = false;
  sound.handleAudioVisibility();
  expect(resume).toHaveBeenCalledOnce();
  sound.duckMusic(false);
  expect(volume.mock.calls.at(-1)![0]).toEqual(normal);
  sound.musicOff();
  expect(sources[0].stop).toHaveBeenCalledOnce();
});

test('failed effects may be retried without downloading already decoded sounds', async () => {
  fetchFile.mockRejectedValueOnce(new Error('offline'));
  sound.primeSound(true);
  await flush();
  sound.primeSound(true);
  await flush();
  expect(fetchFile).toHaveBeenCalledTimes(Object.keys(assets.sounds).length + 1);
  sound.playSound('tick', true);
  expect(sources[0].start).toHaveBeenCalledOnce();
});

test('the four entrances start on the same visual cue and can all be interrupted', async () => {
  sound.primeSound(true);
  await flush();
  for (const path of ['drop', 'rush', 'rise', 'drive'] as const) {
    sound.playSound('reveal', true, 1, path, 150);
    expect(sources.at(-1)?.start).toHaveBeenCalledWith(1.15);
  }
  sound.hush();
  expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true);
});
