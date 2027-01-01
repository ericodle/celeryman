#!/usr/bin/env bash
# Installs the computer's voice (Kokoro), speech recognition (whisper.cpp) and
# the program's window (Qt) into vendor/. Without them: a more robotic voice, no
# microphone, and a browser for the window.
set -euo pipefail
cd "$(dirname "$0")"

# Check for everything setup needs before starting, and report it all at once.
problems=() packages=()
need() { # need COMMAND PACKAGE PURPOSE
  command -v "$1" >/dev/null || { problems+=("$1 is missing: it $3."); packages+=("$2"); }
}
need git git "downloads source code"
need cmake cmake "works out how to build the speech recognizer"
need make make "runs the build that cmake plans"
need g++ g++ "compiles C++ source into a program"
need curl curl "downloads the voice and speech models"
need python3 python3-venv "runs Celery Man"

# An earlier setup keeps using the Python it was made with.
python=python3
[ ! -x vendor/voice-env/bin/python ] || python=vendor/voice-env/bin/python
if command -v "$python" >/dev/null; then
  # The versions that every package in requirements.txt accepts.
  if ! "$python" -c 'import sys; sys.exit(not (3, 12) <= sys.version_info[:2] <= (3, 14))'; then
    problems+=("$("$python" --version) does not fit: the packages in requirements.txt need Python 3.12, 3.13 or 3.14. See \"Dependency hell\" in README.md.")
  fi
  if ! "$python" -c 'import ensurepip, venv' 2>/dev/null; then
    problems+=("python3-venv is missing: it gives this program its own set of Python packages.")
    packages+=(python3-venv)
  fi
fi
[ "$(uname -sm)" = "Linux x86_64" ] || problems+=("This computer is $(uname -sm); Celery Man is made for Linux x86_64.")

if [ ${#problems[@]} -gt 0 ]; then
  echo "Setup can't start yet. Nothing has been downloaded or changed." >&2
  printf '  - %s\n' "${problems[@]}" >&2
  if [ ${#packages[@]} -gt 0 ]; then
    if command -v apt-get >/dev/null; then
      echo "To install what is missing: sudo apt install ${packages[*]}" >&2
    else
      echo "Install what is missing with your package manager; names may differ: ${packages[*]}" >&2
    fi
  fi
  echo "Then run ./setup.sh again." >&2
  exit 1
fi

mkdir -p vendor

WHISPER_COMMIT=96ec4d9823e9d0211944172da35f9f29134af990  # v1.9.6

# fetch FILE SHA256 URL: downloads if missing, and always checks the contents.
fetch() {
  if [ ! -f "$1" ]; then
    curl -fL --retry 3 -o "$1.part" "$3"
    echo "$2  $1.part" | sha256sum --check --quiet
    mv "$1.part" "$1"
  fi
  echo "$2  $1" | sha256sum --check --quiet
}

[ -d vendor/whisper.cpp ] || git clone --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp vendor/whisper.cpp
if [ "$(git -C vendor/whisper.cpp rev-parse HEAD)" != "$WHISPER_COMMIT" ]; then
  echo "vendor/whisper.cpp is not the expected version. Delete it and run this again." >&2
  exit 1
fi
cmake -S vendor/whisper.cpp -B vendor/whisper.cpp/build -DCMAKE_BUILD_TYPE=Release -DWHISPER_BUILD_TESTS=OFF
cmake --build vendor/whisper.cpp/build --target whisper-cli -j "$(nproc)"
fetch vendor/ggml-base.en.bin a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002 \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin

[ -x vendor/voice-env/bin/python ] || python3 -m venv vendor/voice-env
vendor/voice-env/bin/pip -q install --require-hashes -r requirements.txt
mkdir -p vendor/kokoro
KOKORO=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
fetch vendor/kokoro/kokoro-v1.0.onnx 7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5 "$KOKORO/kokoro-v1.0.onnx"
fetch vendor/kokoro/voices-v1.0.bin bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d "$KOKORO/voices-v1.0.bin"
echo "Voice, speech recognition and window ready."
