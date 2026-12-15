"""Renders with scipy 1.16 & numpy, three source stems generated specifically for this sound pack."""

import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import read, write
from pathlib import Path

out = Path("public/assets/sounds")
rate = 44100
random = np.random.default_rng(1072)


def at(t):
    return int(rate * t + 0.5)


def zero(d):
    return np.zeros((at(d), 2))


def filtr(x, lo, hi):
    return sosfilt(
        butter(3, [lo, hi], btype="bandpass", fs=rate, output="sos"), x, axis=0
    )


def slide(x, pan):
    return x[:, None] * np.sqrt([1 - pan, 1 + pan])[None, :]


def env(t, a, d, r):
    return (
        (1 - np.exp(-t / a))
        * np.exp(-t / d)
        * np.minimum(1, (t[-1] - t) / r).clip(0, 1)
    )


def note(hz, d, v, pan=0, timbre=0):
    t = np.arange(at(d)) / rate
    x = 0
    for j, (ratio, amp, sus) in enumerate(
        [
            (1, 0.7, 1),
            (2, 0.28, 0.7),
            (3.001, 0.11, 0.4),
            (4.013, 0.15, 0.21),
            (6.03, 0.085, 0.1),
            (8.19, 0.06, 0.085),
        ]
    ):
        if hz * ratio > 14500:
            continue
        x += (
            amp
            * np.sin(2 * np.pi * ratio * (hz * t + 0.024 * (1 - np.exp(-t / 0.011))))
            * env(t, 0.002 if not timbre else 0.008, d * 0.4 * sus, 0.04)
        )
    return slide(x * v, pan)


def body(d, fromhz, hz, v):
    t = np.arange(at(d)) / rate
    p = 2 * np.pi * (hz * t + 0.035 * (fromhz - hz) * (1 - np.exp(-t / 0.035)))
    return slide(
        (np.sin(p) * 0.82 + np.sin(2 * p) * 0.28 + np.sin(3 * p) * 0.12)
        * env(t, 0.0008, d * 0.26, 0.05)
        * v,
        0,
    )


def noise(d, lo, hi, v):
    t = np.arange(at(d)) / rate
    return slide(
        filtr(random.standard_normal(t.shape), lo, hi)
        * env(t, 0.0005, d * 0.19, 0.01)
        * v,
        0,
    )


def put(y, x, p=0):
    if at(p) >= len(y):
        return
    x = x[: len(y) - at(p)]
    y[at(p) : at(p) + len(x)] += x


def stem(k, begin, d, amp, lo, hi):
    r, x = read("sources/sfx/" + k + ".wav")
    assert r == rate
    x = filtr(x[at(begin) : at(begin + d)] / 32768, lo, hi)
    return x * amp


def print_file(name, y, pk=0.84, mono=False):
    n = len(y)
    y[:40] *= np.linspace(0, 1, 40)[:, None]
    fade = min(at(0.095), int(n * 0.21))
    y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    y = np.tanh(filtr(y, 65, 16300) * 1.45)
    if mono:
        y = y.mean(axis=1)
    y *= pk / np.max(np.abs(y))
    print(name, len(y) / rate, round(10 * np.log10(np.mean(y * y)), 2))
    write(out / (name + ".wav"), rate, (y * 32767).round().astype("int16"))


def echoes(y):
    dry = y.copy()
    for i in range(1, 8):
        put(y, (dry if i % 2 == 0 else dry[:, ::-1]) * 0.16 * 0.69**i, 0.075 * i)


A = 440
D = A * 2 ** (-7 / 12)
y = zero(0.138)
put(y, noise(0.037, 2000, 8200, 0.35))
put(y, note(D * 3, 0.109, 0.3, -0.23))
put(y, note(D * 4, 0.090, 0.25, 0.26), 0.027)
print_file("select", y, 0.53)
y = zero(0.057)
put(y, noise(0.035, 1500, 6700, 0.42))
put(y, body(0.042, 1950, 700, 0.34))
put(y, note(1150, 0.047, 0.185), 0.003)
print_file("tick", y, 0.56, True)
y = zero(0.074)
put(y, body(0.061, 670, 158, 0.44))
put(y, noise(0.048, 680, 4700, 0.34))
put(y, note(D * 3, 0.053, 0.3))
print_file("lock", y, 0.76, True)
# The 320 ms portrait sweep should have cleared before the lock.
for nm, duration, begin in [("start", 0.30, 0.26), ("reroll", 0.206, 0.35)]:
    y = zero(duration)
    put(y, stem("rush", begin, duration, 1.1, 200, 11300))
    put(y, body(0.19, 245, 77, 0.34))
    put(y, noise(0.035, 1100, 8900, 0.31))
    for i, n in enumerate([1, 1.5]):
        put(y, note(D * n, 0.132, 0.185 - i * 0.03, -0.28 + i * 0.57), 0.045 * i)
    print_file(nm, y, 0.79)

# A sharp leading edge with a pitched metallic tail across the 520 ms iris.
y = zero(0.532)
put(y, stem("rush", 0.27, 0.45, 0.83, 770, 13300))
put(y, noise(0.046, 680, 8800, 0.18))
put(y, stem("slam", 0.081, 0.244, 0.52, 2950, 14600), 0.041)
for i, (ratio, amp) in enumerate([(4, 0.074), (6.018, 0.057), (8.03, 0.043)]):
    put(y, note(D * ratio, 0.40 - 0.052 * i, amp, 0.28 * (i-1)), 0.063 + i * 0.009)
echoes(y)
print_file("cut", y, 0.59)

# Differential foley on a shared beat. The recording's metal impact at 105 ms
# coincides with ground contact in the 580 ms shot.
for path in ["reveal", "rush", "drop", "rise"]:
    y = zero(1.335)
    falling = path == "drop"
    air = path == "rise"
    running = path == "rush"
    if running:
        trail = stem("rush", 0.33, 0.47, 1.12, 600, 13800)
        pan = np.linspace(0.08, 0.92, len(trail))
        put(y, trail * np.column_stack((1 - pan, pan)))
        put(y, noise(0.075, 2200, 10400, 0.42), 0.069)
    elif air:
        put(y, stem("rush", 0.22, 0.76, 0.70, 1100, 14100))
        put(y, stem("slam", 0.015, 0.20, 0.43, 500, 9400)[::-1])
        for i in range(3):
            put(y, note([D, D*1.5, D*2][i], 0.35, 0.099, i*.53-.56, 1)[::-1], i*.034)
    elif falling:
        put(y, body(0.736, 180, 59, 0.39), 0.09)
        put(y, stem("slam", 0.058, 1.2, 0.52, 70, 920), 0.146)
        put(y, noise(0.126, 150, 4700, 0.421), 0.074)
    else:
        put(y, noise(0.086, 1800, 11000, 0.22), 0.078)
        put(y, body(0.245, 310, 93, 0.24), 0.044)
    put(y, stem("slam", 0.013, 1.08, 0.42 if air else 0.88, 80, 13200))
    put(y, body(0.528, 205, 70 if not air else 104, 0.31), 0.077)
    for i, (offset, h, amp, p) in enumerate([
        (0.086, 0.5, 0.29, -0.19), (0.147, 1.5, 0.16, 0.23),
        (0.232, 2 if air else 1, 0.155, -0.15)
    ]):
        put(y, note(h * D, 0.62 if i > 0 else 0.475, amp, p, 1), offset)
    echoes(y)
    put(y, stem("crowd", 0.32, 1.23, 0.295, 360, 10400), 0.06)
    y[-at(0.53) :] *= np.linspace(1, 0, at(0.53))[:, None]
    print_file(path, y, 0.88)

for win in (True, False):
    y = zero(0.61 if win else 0.48)
    put(y, body(0.23, 340, 95, 0.16))
    for i, v in enumerate([1, 1.26, 1.5, 2] if win else [1, 0.75]):
        put(
            y,
            note(D * v * (2 if win else 1.5), 0.265, 0.28, 0.29 * (-1) ** i),
            i * 0.066,
        )
    echoes(y)
    print_file("win" if win else "loss", y, 0.62)

# The illustrated sequences are cued 240 ms into the cut. At 360 ms the
# final pose appears, so the drum and the high glass partial land 120 ms in.
y = zero(1.14)
put(y, stem("rush", 0.29, 0.204, 0.82, 330, 6500))
put(y, stem("slam", 0.008, 0.87, 0.97, 80, 6300), 0.012)
put(y, noise(0.094, 720, 5100, 0.5), 0.117)
put(y, body(0.57, 233, 73.42, 0.45), 0.119)
put(y, note(D * 0.5, 0.78, 0.28, -0.1, 1), 0.12)
put(y, note(D * 0.75, 0.49, 0.155, 0.21, 1), 0.178)
put(y, body(0.39, 136, 61, 0.18), 0.296)
put(y, stem("crowd", 0.39, 0.95, 0.21, 490, 7600), 0.14)
echoes(y)
y[-at(0.43):] *= np.linspace(1, 0, at(0.43))[:, None] ** 1.2
print_file("focus", y, 0.86)

y = zero(1.32)
ribbon = stem("rush", 0.28, 0.69, 0.73, 1250, 13750)
pan = np.linspace(0.04, 0.93, len(ribbon))
put(y, ribbon * np.column_stack((pan, 1 - pan)))
put(y, stem("slam", 0.012, 0.89, 0.58, 160, 9800), 0.01)
put(y, body(0.47, 260, 91, 0.31), 0.104)
put(y, note(D, 0.65, 0.235, -0.08, 1), 0.109)
for i, (t, h, amp, p) in enumerate([
    (0.114, 2, 0.17, -0.39), (0.122, 4, 0.14, 0.37),
    (0.229, 3, 0.12, -0.28), (0.312, 4.012, 0.099, 0.55),
    (0.423, 6, 0.066, -0.22),
]):
    put(y, note(h * D, 0.62 + i * 0.047, amp, p, 1), t)
put(y, stem("crowd", 0.36, 1.05, 0.18, 500, 10900), 0.146)
echoes(y)
y[-at(0.52):] *= np.linspace(1, 0, at(0.52))[:, None]
print_file("prism", y, 0.85)
