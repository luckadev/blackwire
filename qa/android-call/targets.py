"""Solid red and blue fields distinguish the two virtual camera inputs."""
import os
import struct
import zlib
from pathlib import Path

assert os.environ["RUNNER_ENVIRONMENT"] == "github-hosted"
folder = Path(os.environ["BW_LAB"])


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


for name, color in [("a", (230, 22, 22)), ("b", (22, 22, 230))]:
    hdr = struct.pack(">IIBBBBB", 640, 480, 8, 2, 0, 0, 0)
    pixels = (b"\0" + bytes(color) * 640) * 480
    image = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", hdr) + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b"")
    (folder / (name + ".png")).write_bytes(image)
