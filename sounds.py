#!/usr/bin/env python3
"""Make the soft tabla + santoor sounds for the countdown and the end of the clock (needs ffmpeg)."""
import array, math, pathlib, subprocess
SR, TAU = 44100, 2 * math.pi
out = pathlib.Path(__file__).parent / 'src/assets/audio'

def ring(secs, parts, g, attack=0.005):  # parts: (frequency, level, decay)
    return [g * min(1, i / SR / attack) * sum(a * math.sin(TAU * f * i / SR) * math.exp(-d * i / SR) for f, a, d in parts) for i in range(int(SR * secs))]
def tin(g=1.0, f=293.7):  # right-hand drum
    return ring(0.45, [(f, 1, 9), (2 * f, .45, 12), (3 * f, .22, 17), (4 * f, .08, 24)], g)
def ge(g=1.0):  # left-hand drum: a low note that bends
    y, ph = [], 0
    for i in range(int(SR * 0.6)):
        t = i / SR; ph += TAU * (82 + 26 * math.exp(-9 * t)) / SR; y.append(g * min(1, t / .005) * math.sin(ph) * math.exp(-6.5 * t))
    return y
def santoor(f, g=1.0):
    return ring(1.5, [(f, 1, 3), (f * 1.0015, .5, 3), (2 * f, .3, 5), (3 * f, .12, 8)], g)
def mix(name, secs, parts, peak):
    y = [0.0] * int(SR * secs)
    for at, s in parts:
        for i, v in enumerate(s, int(at * SR)):
            if i < len(y): y[i] += v
    fade = int(SR * 0.15)
    for i in range(fade): y[-1 - i] *= i / fade
    k = peak * 32767 / max(map(abs, y))
    pcm = array.array('h', (int(v * k) for v in y)).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', out / name], input=pcm, check=True)

D, Fs, A = 293.7, 370, 440
mix('tick.mp3', 0.45, [(0, tin())], 0.5)
mix('go.mp3', 1.1, [(0, ge()), (0, tin(.6)), (0, santoor(D, .35)), (.03, santoor(A, .3)), (.06, santoor(2 * D, .25))], 0.65)
mix('time.mp3', 2.1, [(0, ge()), (0, tin(.5)), (.18, tin(.5)), (.36, ge()), (.36, tin(.6))] + [(.36 + i * .09, santoor(f, .42)) for i, f in enumerate([D, Fs, A, 2 * D])], 0.7)

# Holi fight (fps.js): a pichkari squirt and a wet splash, both from filtered noise.
import random
random.seed(7)
def hiss(secs, lo, hi, g=1.0, decay=14):  # noise whose brightness slides from hi to lo (one-pole low-pass)
    y, s = [], 0.0
    for i in range(int(SR * secs)):
        t = i / SR; k = 1 - math.exp(-TAU * (hi + (lo - hi) * min(1, t / secs)) / SR)
        s += k * (random.uniform(-1, 1) - s); y.append(g * min(1, t / .004) * s * math.exp(-decay * t))
    return y
mix('squirt.mp3', 0.28, [(0, hiss(0.28, 900, 5200, 1, 16)), (0, ring(0.12, [(520, .25, 30)], 1))], 0.55)
mix('splash.mp3', 0.5, [(0, hiss(0.5, 700, 2600, 1, 9)), (0, ring(0.25, [(95, .9, 18)], 1))], 0.6)
