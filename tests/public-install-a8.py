"""Test cancellation only, inside a clean, offline GitHub-hosted emulator."""
import os
import re
import subprocess
import time
from xml.etree import ElementTree as ET

APP = "io.github.luckadev.blackwire.alpha8.test"
GUEST = "Entrar como convidado"
CLOSE = "Fechar"
CREATE = "Criar acesso temporário"
NOTICE = "O acesso fica neste dispositivo. Se sair ou apagar os dados do aplicativo, você perde o acesso à conta."
DUMP = "/sdcard/bw-public-check.xml"


def require(condition, reason):
    if not condition:
        raise SystemExit(reason)


def adb(*args):
    return subprocess.check_output(["adb", "-e", *args], stderr=subprocess.DEVNULL, timeout=20).decode()


def shell(*args):
    return adb("shell", *args)


def focused():
    return any("mCurrentFocus=" in line and APP + "/" in line
               for line in shell("dumpsys", "window").splitlines())


def visible_controls():
    try:
        shell("uiautomator", "dump", DUMP)
        root = ET.fromstring(adb("exec-out", "cat", DUMP))
        return [n for n in root.iter("node") if n.get("package") == APP]
    finally:
        shell("rm", "-f", DUMP)


def prompt(label, dialog):
    require(label in (GUEST, CLOSE), "Only entry or cancellation is permitted")
    for _ in range(8):
        time.sleep(0.6)
        if not focused():
            continue
        try:
            controls = visible_controls()
        except (ET.ParseError, subprocess.SubprocessError):
            continue
        words = [n.get("text", "") or n.get("content-desc", "") for n in controls]
        heading = any("Acesso de convidado" in t for t in words)
        warning = any(NOTICE in t for t in words)
        confirmation = CREATE in words
        if dialog and not (heading and warning and confirmation):
            continue
        if not dialog and (heading or warning or confirmation):
            continue
        choices = [n for n in controls if label in (n.get("text"), n.get("content-desc"))
                   and n.get("enabled") == "true" and n.get("clickable") == "true"]
        if len(choices) == 1:
            return choices[0]
    raise SystemExit("Expected accessible dismissal or sign-in state did not appear")


def press(label, dialog):
    button = prompt(label, dialog)
    match = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", button.get("bounds", ""))
    require(match and focused(), "Expected app and unambiguous action")
    x, y, right, bottom = map(int, match.groups())
    require(right > x and bottom > y, "Invisible action")
    shell("input", "tap", str((x + right) // 2), str((y + bottom) // 2))


def no_capture():
    info = shell("dumpsys", "package", APP)
    require(not re.search(r"android\.permission\.(CAMERA|RECORD_AUDIO): granted=true", info),
            "Unexpected grant")
    require(re.search(r"Media\s*Projection:\s*null\b", shell("dumpsys", "media_projection"), re.I),
            "Unexpected projection")
    require(not re.search(r"ServiceRecord\{.*ProjectionService", shell("dumpsys", "activity", "services", APP)),
            "Unexpected projection service")


require(os.environ["RUNNER_ENVIRONMENT"] == "github-hosted" and
        os.environ["GITHUB_REPOSITORY"] == "luckadev/blackwire" and
        os.environ["GITHUB_REF"] == "refs/heads/qa/public-install-a8-verified" and
        os.environ["GITHUB_ACTOR"] == "luckadev", "Only the isolated test runner")
require(shell("getprop", "ro.kernel.qemu").strip() == "1", "Emulator required")
require(not shell("ip", "route", "show", "default").strip(), "Unexpected network route")
no_capture()
press(GUEST, False)
print("PASS: guest entry is accessible in the downloaded Android package")
press(CLOSE, True)
print("PASS: warning and account creation action visible. Only Fechar requested")
prompt(GUEST, False)
no_capture()
print("PASS: returned to login without creating a guest, granting sensors or starting projection")
