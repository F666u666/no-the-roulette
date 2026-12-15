"""Original 32-bar menu loop. D minor, 136 BPM. Offline synthesis only."""

import numpy as np
from scipy.signal import butter, sosfilt, sawtooth
from scipy.io.wavfile import write
import subprocess
from pathlib import Path

sr = 44100
q = 60 / 136
rng = np.random.default_rng(78413)
bars = 32


def time(n):
    return np.arange(int(np.rint(n * sr))) / sr


def filt(x, hz, kind="lowpass", order=2):
    return sosfilt(butter(order, hz, btype=kind, fs=sr, output="sos"), x, axis=0)


def env(t, attack, decay, rel):
    return (
        (1 - np.exp(-t / attack))
        * np.exp(-t / decay)
        * np.minimum(1, (t[-1] - t) / rel)
    )


def stereo(x, p):
    return np.stack([x * np.sqrt(1 - p), x * np.sqrt(1 + p)], axis=1)


def tune(note):
    return 440 * 2 ** ((note - 69) / 12)


def voice(n, l, role):
    t = time(l * q)
    f = tune(n)
    rnd = rng.uniform()
    if role == "bass":
        a = t * f + 0.015 * (1 - np.exp(-t / 0.01))
        x = (
            np.sin(np.pi * 2 * a) * 0.78
            + filt(sawtooth(a * np.pi * 2, 0.12), 800) * 0.76
        )
        return np.tanh(x * 1.8) * env(t, 0.003, 0.38, 0.036) * 0.83
    if role == "keys":
        a = f * t + 0.0015 * np.sin(t * 31)
        x = np.sin(
            2 * np.pi * a + 0.82 * np.sin(2 * np.pi * a * 3.003) * np.exp(-t / 0.05)
        )
        x += 0.23 * np.sin(2 * np.pi * a * 2.01) + 0.13 * np.sin(
            2 * np.pi * a * 5.01
        ) * np.exp(-t / 0.04)
        return env(t, 0.003, 0.18, 0.06) * x
    if role == "bell":
        a = f * t + 0.003 * np.sin(t * 32)
        x = (
            np.sin(2 * np.pi * a)
            + 0.18 * np.sin(2 * np.pi * a * 2.003)
            + 0.11 * np.sin(2 * np.pi * a * 3.96) * np.exp(-t / 0.1)
        )
        return env(t, 0.003, 0.36, 0.06) * x
    if role == "pad":
        a = sum(
            sawtooth(2 * np.pi * (f * r * t + rng.uniform()), 0.1)
            for r in [0.995, 1, 1.003, 1.006]
        )
        x = filt(a, 2400)
        return env(t, 0.065, 1.35, 0.28) * np.tanh(x / 2)
    if role == "lead":
        a = f * t + 0.025 * np.sin(t * 35) * (1 - np.exp(-t / 0.23))
        x = sum(
            sawtooth(2 * np.pi * (a * r + rng.uniform()), 0.038)
            for r in [0.995, 1, 1.004]
        )
        x = filt(x, 3900)
        return env(t, 0.009, 0.54, 0.061) * np.tanh(x * 0.92)
    if role == "brass":
        a = t * f - 0.084 * (1 - np.exp(-t / 0.036))
        x = sum(sawtooth(2 * np.pi * (r * a + rnd), 0.065) for r in [0.997, 1, 1.007])
        return env(t, 0.021, 0.155, 0.056) * np.tanh(filt(x, 2200, order=3))


def drums(role):
    if role == "kick":
        t = time(0.33)
        x = np.sin(
            2
            * np.pi
            * (
                53 * t
                + 3.1 * (1 - np.exp(-t / 0.016))
                + 0.24 * (1 - np.exp(-t / 0.001))
            )
        )
        x = np.tanh(x * 1.48) * env(t, 0.00045, 0.122, 0.075)
        return (
            x + filt(rng.normal(size=len(t)), 4800) * env(t, 0.0005, 0.005, 0.01) * 0.4
        )
    if role == "snare":
        t = time(0.245)
        x = 0
        for m, f0 in [(1, 192), (0.33, 324), (0.25, 410)]:
            x += (
                m
                * np.sin(2 * np.pi * (t * f0 + 0.62 * (1 - np.exp(-t / 0.011))))
                * env(t, 0.0005, 0.057, 0.04)
            )
        for dt in [0, 0.007, 0.019]:
            a = np.maximum(0, t - dt)
            x += (
                filt(rng.normal(size=len(t)), [900, 10000], "bandpass")
                * env(a, 0.0006, 0.049, 0.035)
                * 0.68
            )
        return np.tanh(x * 1.38)
    if role in ("hat", "open", "crash"):
        d = {"hat": 0.086, "open": 0.245, "crash": 1.49}[role]
        t = time(d)
        x = sum(
            np.sign(np.sin(t * f * 2 * np.pi)) for f in [3912, 4460, 5833, 7207, 8934]
        )
        x = x * 0.18 + rng.normal(size=len(t))
        x = filt(x, [4000 if role == "crash" else 6800, 15800], "bandpass")
        x = np.tanh(x) * env(t, 0.0005 if role != "crash" else 0.01, 0.22 * d, d * 0.32)
        return x
    if role == "sweep":
        t = time(1.5 * q)
        x = filt(rng.normal(size=len(t)), [800, 6500], "bandpass")
        return x * (t / t[-1]) ** 3 * np.minimum(1, (t[-1] - t) / 0.024)


length = round(q * bars * 4 * sr)
bed = np.zeros((length, 2))
harmony = np.zeros_like(bed)
melody = np.zeros_like(bed)


def place(track, s, x, v, p=0):
    k = round(q * s * sr) % length
    x = stereo(x * v, p)
    count = min(len(x), length - k)
    track[k : k + count] += x[:count]
    if count < len(x):
        track[: len(x) - count] += x[count:]


chords = [
    (38, [53, 57, 60, 64]),
    (34, [53, 57, 60, 62]),
    (29, [53, 57, 60, 67]),
    (36, [52, 55, 60, 62]),
    (31, [53, 57, 58, 62]),
    (33, [53, 57, 60, 65]),
    (34, [53, 57, 62, 65]),
    (36, [52, 55, 60, 62]),
]
motif = [
    [(0, 69, 0.42), (0.75, 72, 0.4), (1.5, 74, 1.2), (3.25, 77, 0.5)],
    [(0, 76, 0.85), (1, 74, 0.36), (1.75, 72, 1.45)],
    [(0.5, 69, 0.4), (1, 72, 0.35), (1.75, 67, 0.52), (2.5, 69, 0.7)],
    [(0, 64, 0.54), (0.75, 67, 0.54), (1.5, 72, 1.65)],
    [(0, 74, 0.78), (1, 72, 0.32), (1.5, 70, 0.36), (2, 69, 0.32), (2.75, 67, 1)],
    [(0, 65, 0.38), (0.5, 69, 0.33), (1.25, 72, 0.44), (2, 74, 1.48)],
    [(0, 77, 0.34), (0.75, 76, 0.57), (1.5, 74, 1.32), (3.5, 69, 0.34)],
    [(0, 67, 0.62), (1, 64, 0.44), (1.75, 62, 1.25)],
]
for b in range(bars):
    p = b * 4
    root, voicing = chords[b % 8]
    section = b // 8
    quiet = section == 2

    def hit(at, style, gain, pan=0):
        place(bed, p + at, drums(style), gain, pan)

    kicks = [0, 1.5, 2, 2.75] if b % 2 == 0 else [0, 0.75, 2.5, 3.5]
    if section in (1, 3):
        kicks = [0, 0.75, 1.5, 2.75] if b % 4 != 3 else [0, 1, 1.75, 2.75, 3]
    if quiet:
        kicks = [0, 2.5]
    for m in kicks:
        hit(m, "kick", 0.77 if m % 1 == 0 else 0.58)
    for m in [2] if section != 3 else [1, 3]:
        hit(m, "snare", 0.44)
    if b % 4 == 3:
        hit(3.5, "snare", 0.21, 0.28)
    if b % 8 == 7:
        hit(3.75, "snare", 0.25, -0.23)
        hit(2.5, "sweep", 0.108)
    if b % 8 == 0:
        hit(0, "crash", 0.197, 0.22)
    for i in range(8):
        hit(
            i * 0.5,
            "open" if i % 4 == 3 and not quiet else "hat",
            0.1 if i % 2 else 0.055,
            (-1) ** i * 0.28,
        )
        if not quiet and i % 4 in (2, 3):
            hit(i * 0.5 + 0.264, "hat", 0.04, 0.4)
    for slot, offset, d in [
        (0, 0, 0.47),
        (0.75, 0, 0.24),
        (1, 12, 0.29),
        (1.5, 0, 0.41),
        (2, 0, 0.45),
        (2.5, 7, 0.24),
        (2.75, 12, 0.4),
        (3.5, 0, 0.42),
    ]:
        if quiet and slot not in [0, 1.5, 2.75]:
            continue
        place(
            harmony,
            p + slot,
            voice(root + offset, d, "bass"),
            0.32 if offset == 0 else 0.205,
        )
    for i, n in enumerate(voicing):
        place(
            harmony,
            p,
            voice(n, 4.16, "pad"),
            0.095 if quiet else 0.075,
            (i % 2 - 0.5) * 1.4,
        )
        if not quiet:
            for m in [0.5, 1.5, 2.75] if b % 2 == 0 else [0.5, 2.5, 3.5]:
                place(
                    harmony, p + m, voice(n, 0.53, "brass"), 0.075, (i % 2 - 0.5) * 0.84
                )
    for i in (range(0,8,2) if quiet else [1, 3, 5, 6]):
        n = voicing[[0, 3, 2, 1, 3, 1, 2, 0][i % 8]] + 12
        place(
            harmony,
            p + i * 0.5,
            voice(n, 0.68, "keys"),
            0.047 if quiet else 0.033,
            (-1) ** i * 0.54,
        )
    if section in (1, 3) or b in [3, 7, 21, 23]:
        for start, n, d in motif[b % 8]:
            place(
                melody,
                p + start,
                voice(n, d, "lead" if not quiet else "keys"),
                0.100 if not quiet else 0.075,
            )
            place(
                melody,
                p + start,
                voice(n + 12, d + 0.16, "bell"),
                0.037 if section == 3 else 0.016,
                -0.2,
            )
    elif b % 2 == 0:
        for start, n, d in [(0, 74, 0.48), (0.75, 69, 0.36), (1.5, 72, 0.97)]:
            place(melody, p + start, voice(n, d, "keys"), 0.051, 0.18)
for track, amt in [(melody, 0.27), (harmony, 0.102)]:
    dry = track.copy()
    for i in range(1, 6):
        track += (
            np.roll(dry[:, ::-1] if i % 2 else dry, int(sr * q * 0.75 * i), axis=0)
            * amt
            * 0.55 ** (i - 1)
        )
t = np.arange(length) / sr
comp = (1 - 0.36 * np.exp(-np.remainder(t, q) / 0.092))[:, None]
x = filt(bed + comp * (harmony + melody), 33, "highpass")
x = np.tanh(1.3 * x)
print(len(x) / sr, np.max(abs(x)), 10 * np.log10(np.mean(x * x)))
dest = Path("work/arcade/ost.wav")
dest.parent.mkdir(exist_ok=True, parents=True)
write(dest, sr, (x * 28500).round().astype("int16"))

subprocess.run(
    [
        "ffmpeg",
        "-nostdin",
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(dest),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "144k",
        "-metadata",
        "title=Orbit Line",
        "-metadata",
        "artist=脳THEルーレット",
        "public/assets/arena/orbit.mp3",
    ],
    check=True,
)
