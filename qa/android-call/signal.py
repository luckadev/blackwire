"""Diagnostic bursts into a virtual microphone. Never captures or saves audio."""
from array import array
from math import sin, pi
import os
import sys

# Short rising sweeps interrupted by silence. Keep the source time-varying.
period = 48000
wave = array("h")
for i in range(period):
    t = i / period
    gain = min(1, i / 480, max(0, (41000 - i) / 960))
    wave.append(int(10500 * gain * sin(2 * pi * t * (245 + 570 * t))))
try:
    while True:
        sys.stdout.buffer.write(wave)
except BrokenPipeError:
    os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
