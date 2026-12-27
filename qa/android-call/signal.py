"""Play a locally generated test phrase into a virtual input on the runner."""
import os
from pathlib import Path
import subprocess
import sys
import wave

assert os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
file = Path(os.environ["BW_LAB"]) / "phrase.wav"
subprocess.run(["espeak-ng", "-v", "pt-br", "-s", "164", "-a", "145", "-w", str(file),
                "Teste de voz do aplicativo. Um, dois, três, quatro. "
                "A câmera está desligada. Você consegue ouvir a minha voz? "
                "Agora a chamada continua com a imagem e o som."], check=True)
with wave.open(str(file), "rb") as stream:
    assert stream.getparams()[:3] == (1, 2, 22050)
    data = stream.readframes(stream.getnframes())
assert len(data) > 22050 * 4
try:
    while True:
        sys.stdout.buffer.write(data)
except BrokenPipeError:
    os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
