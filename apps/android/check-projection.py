"""Prepare or inspect the explicitly selected, non-lab screen test package."""
from hashlib import sha256
from os import environ
from pathlib import Path
from subprocess import check_output
from sys import argv
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ANDROID = "http://schemas.android.com/apk/res/android"
A = "{" + ANDROID + "}"
DIR = Path(__file__).resolve().parent
PACKAGE = "io.github.luckadev.blackwire"
LABEL = "BLACKWIRE Tela 1"


def require(condition, problem):
    if not condition:
        raise SystemExit(problem)


def prepare(path):
    # Only write a temporary manifest. Never patch the base app or include
    # the lab's certificates, debug hooks, fixture endpoints or test UI.
    ET.register_namespace("android", ANDROID)
    manifest = ET.parse(DIR / "AndroidManifest.xml")
    extra = ET.parse(DIR / "projection.xml")
    app = manifest.find("application")
    app.set(A + "label", LABEL)
    app.extend(extra.find("application"))
    for permission in extra.findall("uses-permission"):
        manifest.getroot().insert(1, permission)
    with path.open("xb") as target:
        manifest.write(target, encoding="utf-8", xml_declaration=True)


def check_manifest(path):
    # Read the final binary manifest after aapt2 renamed the package.
    analyzer = Path(environ["ANDROID_HOME"]) / "cmdline-tools/latest/bin/apkanalyzer"
    root = ET.fromstring(check_output([analyzer, "manifest", "print", path]))
    require(root.get("package") == PACKAGE + ".screen1.test", "Unexpected screen package")
    expected = {"android.permission." + name for name in (
        "INTERNET", "CAMERA", "RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS",
        "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_MEDIA_PROJECTION",
    )}
    permissions = [p for p in root if p.tag.startswith("uses-permission")]
    require(all(p.tag == "uses-permission" and A + "maxSdkVersion" not in p.attrib
                for p in permissions), "Unexpected SDK filter in screen test permissions")
    actual = [p.get(A + "name") for p in permissions]
    require(set(actual) == expected and len(actual) == len(expected),
            "Unexpected permission list in screen test APK")
    app = root.find("application")
    require(app.get(A + "label") == LABEL and
            app.get(A + "debuggable", "false") == "false" and
            app.get(A + "allowBackup") == app.get(A + "usesCleartextTraffic") == "false" and
            A + "networkSecurityConfig" not in app.attrib, "Unexpected application settings")
    require(sorted(node.tag for node in app) == ["activity", "receiver", "service"],
            "Unexpected screen test components")
    service = app.find("service")
    stop = app.find("receiver")
    require(all(node.get(A + "enabled", "true") == "true" for node in
                (app, app.find("activity"), service, stop)), "Unexpected disabled component")
    name = PACKAGE + ".ProjectionService"
    require(service.get(A + "name") == name and stop.get(A + "name") == name + "$Stop" and
            service.get(A + "exported") == stop.get(A + "exported") == "false" and
            service.get(A + "stopWithTask") == "true", "Unexpected projection components")
    kind = service.get(A + "foregroundServiceType", "")
    # Depending on SDK version the analyzer may render a flag as its integer.
    require(kind == "mediaProjection" or int(kind or "0", 0) == 0x20,
            "Expected mediaProjection as the only foreground service type")


def check_contents(path):
    assets = {"index.html", "app.js", "media.css", "ui.css", "mark.svg", "NOTICES.txt"}
    dist = DIR.parent.parent / "dist"
    with ZipFile(path) as apk:
        names = apk.namelist()
        require(len(names) == len(set(names)) and
                {n for n in names if n.startswith("assets/")} == {"assets/" + n for n in assets},
                "Unexpected or duplicate assets")
        require(not any(n.endswith((".pem", ".crt", ".key", ".jks", ".keystore", ".p12", "/lab.xml"))
                        for n in names), "Lab or signing material in screen test APK")
        require([n for n in names if n.endswith(".dex")] == ["classes.dex"], "Unexpected DEX files")
        dex = apk.read("classes.dex")
        require(not any(x in dex for x in (b"setWebContentsDebuggingEnabled", b"Testar cores",
                                           b".medialab.test")), "Unexpected lab code")
        for item in sorted(assets):
            data = apk.read("assets/" + item)
            digest = sha256(data).hexdigest()
            require(digest == sha256((dist / item).read_bytes()).hexdigest(),
                    "Asset mismatch: " + item)
            print("Verified screen test asset SHA256", item, digest)
            if item in ("app.js", "index.html"):
                require(b".supabase.co" in data and not any(x in data for x in
                        (b"turn:127.0.0.1", b"https://localhost:4443", b"http://127.0.0.1:54321")),
                        "Unexpected test network configuration")


if __name__ == "__main__":
    require(environ.get("GITHUB_ACTIONS") == "true" and
            environ.get("RUNNER_ENVIRONMENT") == "github-hosted", "Hosted test runner required")
    command, file_name = argv[1:]
    if command == "prepare":
        prepare(Path(file_name))
    elif command == "verify":
        check_manifest(Path(file_name))
        check_contents(Path(file_name))
        print("Verified standalone screen test package and private projection components.")
    else:
        raise SystemExit("Expected prepare or verify")
