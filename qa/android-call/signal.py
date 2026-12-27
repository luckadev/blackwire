"""Create a synthetic input for the Android emulator's WAV driver in CI."""
from array import array
from math import sin, pi
import os
import sys
import wave

assert os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
period = 48000
data = array("h")
for i in range(period):
    t = i / period
    gain = min(1, i / 480, max(0, (41000 - i) / 960))
    sample = int(10500 * gain * sin(2 * pi * t * (245 + 570 * t)))
    data.append(sample)
with wave.open(sys.argv[1], "wb") as file:
    file.setparams((1, 2, period, 0, "NONE", "not compressed"))
    file.writeframes(data.tobytes() * 10)
assert os.stat(sys.argv[1]).st_size == 44 + 20 * period
