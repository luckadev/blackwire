"""Send generated PCM to the runner's Android virtual device only."""
import os
from pathlib import Path
import sys
import wave

import grpc
import emulator_controller_pb2 as proto

assert os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
roots = [os.getenv("XDG_RUNTIME_DIR"), f"/run/user/{os.getuid()}",
         os.getenv("ANDROID_EMULATOR_HOME"), Path.home() / ".android", f"/tmp/android-{os.getuid()}"]
entries = {f.resolve() for d in roots if d for f in (Path(d) / "avd/running").glob("pid_*.ini")}
if len(entries) != 1:
    sys.exit("Expected exactly one local emulator")
ini = entries.pop()
assert ini.stat().st_uid == os.getuid()
meta = dict(line.strip().split("=", 1) for line in ini.read_text().splitlines() if "=" in line)
if not meta.get("grpc.token") or not meta.get("grpc.port", "").isdecimal():
    sys.exit("No authenticated local emulator API")
endpoint = "127.0.0.1:" + str(int(meta["grpc.port"]))
auth = (("authorization", "Bearer " + meta["grpc.token"]),)


def frames():
    with wave.open(os.environ["BW_LAB"] + "/in.wav", "rb") as data:
        assert data.getparams()[:3] == (2, 2, 44100)
        fmt = proto.AudioFormat(samplingRate=44100, channels=proto.AudioFormat.Stereo,
                                format=proto.AudioFormat.AUD_FMT_S16)
        while True:
            packet = data.readframes(882)
            if packet:
                yield proto.AudioPacket(format=fmt, audio=packet)
            else:
                data.rewind()


with grpc.insecure_channel(endpoint, options=[("grpc.enable_http_proxy", 0)]) as channel:
    send = channel.stream_unary("/android.emulation.control.EmulatorController/injectAudio",
                                request_serializer=proto.AudioPacket.SerializeToString)
    print("Feeding diagnostic PCM16 to the virtual microphone via loopback")
    try:
        send(frames(), metadata=auth, timeout=360)
    except grpc.RpcError as err:
        sys.exit("Virtual microphone stopped: " + err.code().name)
