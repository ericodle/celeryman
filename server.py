#!/usr/bin/env python3
"""Local server for Celery Man: static files, voice, hearing and printouts.

Standard library only. Listens on 127.0.0.1 and talks to nothing else.
"""
import argparse
import ctypes
import ctypes.util
import hashlib
import importlib.util
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import wave
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
CUSTOM = WEB / "custom"
PRINTOUTS = ROOT / "printouts"
PROFILE = Path.home() / ".local/share/celeryman/browser"
WHISPER = ROOT / "vendor/whisper.cpp/build/bin/whisper-cli"
MODEL = ROOT / "vendor/ggml-base.en.bin"
KOKORO = ROOT / "vendor/kokoro"
SPOKEN = KOKORO / "spoken"
MAX_BODY = 25 * 1024 * 1024
MAX_SPOKEN = 200  # stored lines of speech
# The page may load only its own files, and no other page may embed it.
CSP = (
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)
WHISPER_PROMPT = (
    "Computer, load up Celery Man. Add Oyster. Kick up the 4d3d3d3. "
    "Give me a printout. Tayne, hat wobble, Flarhgunnstow."
)


class NaturalVoice:
    """Kokoro's stock voices. Each line is made once, then kept."""

    # Voices joined by "+" are blended equally. Onyx is the deepest American
    # voice; Michael, the most natural, lifts it a little (to about 100 Hz).
    CAST = {"computer": ("am_onyx+am_michael", 0.95), "tayne": ("am_fenrir", 1.05)}
    # Prepared in the background so that replies are immediate.
    COMMON = [
        "What is your name?", "Yes.", "Okay.", "Yes?", "Not computing. Please repeat.",
        "four dee three dee three dee three Engaged.",
        "I have a beta sequence I've been working on. Would you like to see it?",
        "This is not suitable for work. Are you sure?",
        "No sequence is loaded.",
        "four dee three dee three dee three Disengaged.",
    ]

    def __init__(self):
        from kokoro_onnx import Kokoro
        self.model = Kokoro(str(KOKORO / "kokoro-v1.0.onnx"), str(KOKORO / "voices-v1.0.bin"))
        self.lock = threading.Lock()
        SPOKEN.mkdir(parents=True, exist_ok=True)

    def prepare(self):
        for text in self.COMMON:
            self.say(text)

    def prune(self):
        """Keep only the newest lines, so storage can't grow without limit."""
        lines = sorted(SPOKEN.glob("*.wav"), key=lambda p: p.stat().st_mtime)
        for old in lines[:-MAX_SPOKEN]:
            old.unlink(missing_ok=True)

    def say(self, text, who="computer"):
        voice, speed = self.CAST[who]
        key = hashlib.sha256(f"{voice}|{speed}|{text}".encode()).hexdigest()[:24]
        path = SPOKEN / f"{key}.wav"
        with self.lock:
            if not path.is_file():
                styles = [self.model.get_voice_style(v) for v in voice.split("+")]
                samples, rate = self.model.create(text, voice=sum(styles) / len(styles), speed=speed, lang="en-us")
                out = io.BytesIO()
                with wave.open(out, "wb") as w:
                    w.setnchannels(1)
                    w.setsampwidth(2)
                    w.setframerate(rate)
                    w.writeframes((samples.clip(-1, 1) * 32767).astype("<i2").tobytes())
                part = path.with_suffix(".part")
                part.write_bytes(out.getvalue())
                part.replace(path)
                self.prune()
            return path.read_bytes()


def make_voice():
    """The natural voice if ./setup.sh installed it, otherwise eSpeak, otherwise None."""
    try:
        return NaturalVoice()
    except Exception as e:  # missing or broken install: still start
        print(f"Using the basic voice; run ./setup.sh for the real one ({e})")
    voice = Voice()
    return voice if voice.lib else None


class Voice:
    """Speech through the system's libespeak-ng, returned as WAV bytes."""

    CALLBACK = ctypes.CFUNCTYPE(
        ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p
    )

    def __init__(self):
        self.lock = threading.Lock()
        self.chunks = []
        self.lib = None
        name = ctypes.util.find_library("espeak-ng") or "libespeak-ng.so.1"
        try:
            lib = ctypes.CDLL(name)
        except OSError:
            return
        # 2 = synchronous synthesis to the callback; 0x8000 = don't exit on error
        self.rate = lib.espeak_Initialize(2, 0, None, 0x8000)
        if self.rate <= 0:
            return
        self.callback = self.CALLBACK(self._collect)  # keep a reference alive
        lib.espeak_SetSynthCallback(self.callback)
        lib.espeak_SetVoiceByName(b"en-us")
        lib.espeak_SetParameter(1, 150, 0)  # rate
        lib.espeak_SetParameter(3, 5, 0)  # pitch
        lib.espeak_SetParameter(4, 12, 0)  # range: nearly flat
        lib.espeak_Synth.argtypes = [
            ctypes.c_char_p, ctypes.c_size_t, ctypes.c_uint, ctypes.c_int,
            ctypes.c_uint, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p,
        ]
        self.lib = lib

    def _collect(self, samples, count, _events):
        if samples and count > 0:
            self.chunks.append(ctypes.string_at(samples, count * 2))
        return 0

    def say(self, text, who="computer"):
        data = text.encode()
        with self.lock:
            self.chunks = []
            self.lib.espeak_Synth(data, len(data) + 1, 0, 1, 0, 1, None, None)
            pcm = b"".join(self.chunks)
        out = io.BytesIO()
        with wave.open(out, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(self.rate)
            w.writeframes(pcm)
        return out.getvalue()


def can_hear():
    return WHISPER.is_file() and MODEL.is_file()


def hear(wav_bytes):
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        f.write(wav_bytes)
        f.flush()
        result = subprocess.run(
            [str(WHISPER), "-m", str(MODEL), "-f", f.name, "-nt", "-np",
             "-l", "en", "-t", "8", "--prompt", WHISPER_PROMPT],
            capture_output=True, text=True, timeout=60,
        )
    if result.returncode != 0:
        raise RuntimeError(result.stderr[-500:])
    # Drop annotations such as [BLANK_AUDIO] and (music)
    return re.sub(r"[\[(][^\])]*[\])]", "", result.stdout).strip()


class Handler(SimpleHTTPRequestHandler):
    voice = None
    hosts = set()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        super().end_headers()

    def reply(self, body, kind="application/json", status=200):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def local(self):
        """Reject other websites reaching this server through the browser."""
        origin = self.headers.get("Origin")
        # Browsers send no Origin for media and images, but do say where the
        # request came from: "none" means the user opened the page directly.
        site = self.headers.get("Sec-Fetch-Site")
        ok = (
            self.headers.get("Host") in self.hosts
            and (origin is None or urlparse(origin).netloc in self.hosts)
            and site in (None, "same-origin", "none")
        )
        if not ok:
            self.reply({"error": "forbidden"}, status=403)
        return ok

    def list_directory(self, path):
        self.send_error(404)

    def do_HEAD(self):
        if self.local():
            super().do_HEAD()

    def do_GET(self):
        if not self.local():
            return
        url = urlparse(self.path)
        if url.path == "/api/status":
            videos = sorted(
                p.name for p in CUSTOM.iterdir() if p.suffix in (".webm", ".mp4")
            )
            self.reply({"voice": self.voice is not None,
                        "hearing": can_hear(), "custom": videos})
        elif url.path == "/api/say":
            query = parse_qs(url.query)
            text = query.get("text", [""])[0][:400]
            who = "tayne" if query.get("who") == ["tayne"] else "computer"
            if self.voice is None or not text:
                self.reply({"error": "no voice"}, status=503)
            else:
                self.reply(self.voice.say(text, who), "audio/wav")
        else:
            super().do_GET()

    def do_POST(self):
        if not self.local():
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if not 0 < length <= MAX_BODY:
            self.close_connection = True
            return self.reply({"error": "bad size"}, status=413)
        body = self.rfile.read(length)
        url = urlparse(self.path)
        try:
            if url.path == "/api/hear":
                if not can_hear():
                    return self.reply({"error": "run ./setup.sh first"}, status=503)
                self.reply({"text": hear(body)})
            elif url.path == "/api/print":
                self.print_out(body, parse_qs(url.query))
            else:
                self.reply({"error": "not found"}, status=404)
        except (RuntimeError, OSError, subprocess.SubprocessError) as e:
            self.reply({"error": str(e)}, status=500)

    def print_out(self, body, query):
        if not body.startswith(b"\x89PNG"):
            return self.reply({"error": "not a PNG"}, status=400)
        name = re.sub(r"[^a-z0-9]+", "-", query.get("name", ["printout"])[0].lower())
        PRINTOUTS.mkdir(exist_ok=True)
        path = PRINTOUTS / f"{name.strip('-')[:60] or 'printout'}-{time.time_ns() // 10**6}.png"
        path.write_bytes(body)
        paper = False
        if query.get("paper") == ["1"] and shutil.which("lp"):
            paper = subprocess.run(
                ["lp", str(path)], capture_output=True, timeout=20
            ).returncode == 0
        self.reply({"file": str(path), "paper": paper})


class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # The page closing in the middle of a download is normal, not an error.
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def windows(url):
    """Ways to show the app in a window of its own, best first."""
    try:
        own = importlib.util.find_spec("PySide6.QtWebEngineWidgets")
    except ImportError:
        own = None
    if own:
        yield [sys.executable, str(ROOT / "window.py"), url]
    # Browsers stay silent until the user clicks, which would mute the opening
    # question. Chrome can waive that, but only with a separate profile.
    for name in ("google-chrome", "chromium", "brave-browser"):
        if path := shutil.which(name):
            PROFILE.mkdir(parents=True, exist_ok=True)
            yield [path, f"--app={url}", f"--user-data-dir={PROFILE}",
                   "--autoplay-policy=no-user-gesture-required",
                   "--no-first-run", "--no-default-browser-check", "--start-fullscreen"]


def show(url):
    """Show the app until its window is closed."""
    for command in windows(url):
        started = time.monotonic()
        window = subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            code = window.wait()
        except KeyboardInterrupt:
            window.terminate()
            window.wait(5)
            raise
        if code == 0 or time.monotonic() - started > 10:
            return
        print(f"{Path(command[0]).name} could not open a window; trying another way")
    webbrowser.open(url)
    threading.Event().wait()


def main():
    ap = argparse.ArgumentParser(description="Celery Man")
    ap.add_argument("--port", type=int, default=4333)
    ap.add_argument("--no-window", action="store_true", help="only run the server")
    args = ap.parse_args()
    CUSTOM.mkdir(exist_ok=True)
    Handler.voice = make_voice()
    Handler.hosts = {f"127.0.0.1:{args.port}", f"localhost:{args.port}"}
    try:
        server = Server(("127.0.0.1", args.port), Handler)
    except OSError as e:
        raise SystemExit(f"Cannot use port {args.port} ({e.strerror}). "
                         "Is Celery Man already running?")
    url = f"http://localhost:{args.port}/"
    print(f"Celery Man is ready at {url}  (Ctrl+C to quit)", flush=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if isinstance(Handler.voice, NaturalVoice):
        # Give the greeting a head start
        warm = threading.Timer(3, Handler.voice.prepare)
        warm.daemon = True
        warm.start()
    try:
        if args.no_window:
            threading.Event().wait()
        else:
            show(url)
    except KeyboardInterrupt:
        print()


if __name__ == "__main__":
    main()
