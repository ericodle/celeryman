# Celery Man

Ask the computer for dance sequences, in the spirit of the *Tim and Eric Awesome
Show, Great Job!* sketch. The dancers, music and artwork are original.
Everything runs on this machine; no speech or video leaves it.

## Why this repository exists

It is practice for people new to software development. The dancing is the reward;
the skill is **getting a program from its source code and building it yourself**.

Every program you use was written by people, and somewhere its source code exists.
Software you buy or download ready to run usually leaves that code out: you get
the *compiled* result, a binary file made for the computer rather than for
readers. But it began as a folder of source code like this one.

The classic way to install a program is to download its source and build it. Today
that usually means cloning a Git repository, often from GitHub, and building from
there. [Setup](#setup) walks you through it on Linux, including the part that
trips up most people: software depends on other software, and the versions have to
fit together.

## The program

It opens full screen in a window of its own (F11 leaves full screen, **Quit**
closes it), and closing the window quits the program. No browser is needed. If
the window can't open, it tries Chrome, Chromium or Brave, then the default
browser, which may mute the opening question. Its data is kept in
`~/.local/share/celeryman`.

It first asks your name, and uses it from then on. The line under the terminal
suggests what to say next. Type it exactly as shown, including capitals and
punctuation, or click **Mic off** to speak instead. Speech is more relaxed: you
can use your own words, and ask for things that are not suggested. Windows can
be dragged and closed.

The interface is modeled on the sketch's Cinco Identity Generator 2.5. The voice
blends Kokoro's stock "Onyx" and "Michael"; without it the program falls back to
the system's robotic `libespeak-ng`. To try another, change `CAST` in
`server.py`.

This is a fan project, not affiliated with the show or Adult Swim. The terminal
font is Jersey 10, under the license in `web/fonts/OFL.txt`.

## Requirements

- Linux with a desktop, on a 64-bit Intel or AMD computer. Tested on Debian 13
  with Python 3.13. No GPU is needed.
- About 2 GB of free disk space, 4 GB of memory (8 GB is comfortable) and at
  least 2 processor cores. A microphone is optional.
- Python 3.12, 3.13 or 3.14. [Dependency hell](#dependency-hell) explains why.
- For setup: python3-venv, git, cmake, make, g++, curl and an internet connection.
  After that it works offline.

## Setup

You probably don't have everything this program needs yet. That is normal, and
finding out what is missing is part of the exercise.

### 1. See what you have

    python3 --version
    git --version
    cmake --version
    make --version
    g++ --version
    curl --version

"Command not found" means that tool is missing. Python must be 3.12, 3.13 or 3.14.

### 2. Install the missing tools

On Debian or Ubuntu:

    sudo apt update
    sudo apt install git python3-venv cmake make g++ curl

On other distributions, use your own package manager; package names may differ.

| Tool | What it is for |
| --- | --- |
| `git` | downloads source code, along with its history |
| `g++` | the compiler: turns C and C++ source into a program the computer can run |
| `cmake` | works out how to build a large project, then starts the build |
| `make` | runs the build that `cmake` plans, one compiler command at a time |
| `python3-venv` | gives this program a private set of Python packages |
| `curl` | downloads files, here the voice and speech models |

### 3. Get the source code

    git clone https://github.com/ericodle/celeryman.git
    cd celeryman

You now have the whole program in readable form. Open `server.py` and look around.

### 4. Build it

Read `setup.sh` before you run it. That is a good habit with any script from the
internet, and this one is short.

    ./setup.sh

This is needed only once, and can take a while. Everything it makes goes into
`vendor/`. It does three different things:

- **Builds from source:** downloads the C++ code of whisper.cpp, the speech
  recognizer, and compiles it on your computer.
- **Installs ready-made packages:** downloads the Python packages listed in
  `requirements.txt`. Somebody else already built these from their source.
- **Downloads data:** the voice and speech models. These are not code.

It first checks for the tools above and a suitable Python, and lists anything
missing before it changes anything. If it stops later with an error, read the last few lines first; they usually name what
is missing. Fix that and run it again. Finished downloads are kept.

### 5. Run it

    ./celeryman

`--port` and `--no-window` are optional. To start it from any folder by typing
`celeryman`, run this once from inside the project folder:

    mkdir -p ~/.local/bin
    ln -s "$PWD/celeryman" ~/.local/bin/celeryman

If the command is not found, log out and back in.

### 6. Compare source code with a compiled program

    head vendor/whisper.cpp/examples/cli/cli.cpp
    head -c 300 vendor/whisper.cpp/build/bin/whisper-cli | od -c

The first is what people wrote. The second is what the compiler made from it, and
is all you would get from a program that ships without its source.

Python and JavaScript, which the rest of Celery Man is written in, skip this step:
another program reads their source and runs it directly.

## Dependency hell

Programs are built on other programs, which are built on others. Celery Man needs
just two Python packages, `kokoro-onnx` for the voice and `pyside6-webengine` for
the window. Those bring in 15 more.

Each one states which versions of the others it accepts, and every rule has to
hold at once. In this project:

| Package | Accepts |
| --- | --- |
| `numpy` 2.5.5 | Python 3.12 or newer |
| `kokoro-onnx` 0.7.0 | Python 3.10 to 3.14, and `numpy` 2.0.2 or newer |
| `pyside6-webengine` 6.12.1.140 | exactly `pyside6-addons` 6.12.1 |

Only Python 3.12, 3.13 and 3.14 satisfy them all. When no version fits every rule,
or fixing one package breaks another, you are in *dependency hell*.

To see a conflict safely, ask for an old `numpy` next to the voice package.
`--dry-run` means nothing is installed:

    vendor/voice-env/bin/pip install --dry-run "numpy==2.0.0" "kokoro-onnx==0.7.0"

This project stays out of trouble in three ways, all common practice:

- **Exact versions.** `requirements.txt` names one version of every package, a
  combination known to work, and `setup.sh` does the same for whisper.cpp.
- **Checksums.** The long `sha256` codes are fingerprints. If a download differs
  from the one that was tested, setup stops.
- **Isolation.** The packages live in `vendor/voice-env`, a *virtual environment*,
  so they can't clash with other programs on your computer.

To start over, delete `vendor/` and run `./setup.sh` again.

## Things to say out loud

With the microphone on:

- Load up Celery Man, please / Add Oyster / Remove Oyster / Show me three Oysters
- Could you kick up the 4d3d3d3? / Turn off the 4d3d3d3
- Give me a printout of Oyster smiling (add "on paper" to use the default printer)
- Do we have any new sequences? Then yes or no. Tayne comes first each
  time you open the program; after that, each one is newly invented. Load those
  again later by name.
- Hat wobble, Flarhgunnstow, spin, robot, sprinkler, twist, slide (or "stop the ...")
- Faster, slower, bigger, smaller, smile, freeze, resume, make Tayne purple
- Stop the music / clear
- A nude Tayne. Ask twice. When the phone rings, "I'll get it later" plays the
  closing flourish and quits the program.

Printouts are saved in `printouts/`.

## Add yourself

Film yourself dancing, full body, in front of a green screen. Then:

    ffmpeg -i me.mp4 -an -vf "chromakey=0x00ff00:0.2:0.08,scale=-2:720,format=yuva420p" \
      -c:v libvpx-vp9 -b:v 2M web/custom/my-name.webm

Reload and say "load up My Name" out loud. The file name is the sequence name. Crop the
video so your feet are at the bottom edge. Spin and Flarhgunnstow move the whole
picture; moves that need a posable body, such as hat wobble, have no effect.

## Code

- `server.py`: static files, voice, hearing, printouts (127.0.0.1 only)
- `window.py`: the window, using Qt (PySide6)
- `web/js/script.js`: the suggested lines, in order
- `web/js/parser.js`: English to commands. Tests: `npm test`
- `web/js/dancers.js`: costumes, moves and drawing; add dancers to `DANCERS`
- `web/js/stage.js`, `music.js`, `mic.js`, `app.js`: windows, sound, microphone, wiring

## License

MIT; see `LICENSE`. It covers this project's own code and artwork, not the font
(SIL Open Font License) or anything belonging to the show, including its names,
characters and dialogue.
