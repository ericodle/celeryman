# Celeryman, the repository

This repository offers a free linux implementation of the famous *Tim and Eric Awesome
Show, Great Job!* sketch with the same name. The dancers, music and artwork are original creations.

## Celeryman, the tutorial

This repo serves as a tutorial for people new to software development.
Can you **get a program to run from its source code and build it yourself**?

Software is written in some programming language (source code), but the software 
you buy or download usually leaves that code out. Instead of giving you their 
full work, they give you a *compiled* binary file made for the computer rather than for human
readers.

The classic way to install a program is to download its source and build it. Today,
that usually means cloning a Git repository, often from GitHub, and building from
there.

## Celeryman, the requirements

- Linux machine with Python 3.13 installed. No GPU is needed.
- About 2 GB of free disk space, 4 GB of memory (8 GB is comfortable) and at
  least 2 processor cores. A microphone is optional.
- Python 3.12, 3.13 or 3.14. [Dependency hell](#dependency-hell) explains why.
- For setup: python3-venv, git, cmake, make, g++, curl and an internet connection.

## Celeryman, the setup

You probably don't have everything this program needs yet. That is normal.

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

- **Builds from source:** downloads the C++ code of whisper.cpp, (speech
  recognizer) and compiles it on your computer.
- **Installs ready-made packages:** downloads the Python packages listed in
  `requirements.txt`. Somebody else already built these from their source code.
- **Downloads data:** the voice and speech models.

### 5. Run it

    ./celeryman

To start it from any folder by typing `celeryman`, run this once from inside the project folder:

    mkdir -p ~/.local/bin
    ln -s "$PWD/celeryman" ~/.local/bin/celeryman

If the command is not found, log out and back in.
If you skip pinning to /.local/bin, then you have to go into /home/wherever-you-cloned-the-celeryman-repository/
to run it.

## Dependency hell

Programs are built on other programs. Celeryman needs
just two Python packages, `kokoro-onnx` for the voice and `pyside6-webengine` for
the window.

In this project:

| Package | Accepts |
| --- | --- |
| `numpy` 2.5.5 | Python 3.12 or newer |
| `kokoro-onnx` 0.7.0 | Python 3.10 to 3.14, and `numpy` 2.0.2 or newer |
| `pyside6-webengine` 6.12.1.140 | exactly `pyside6-addons` 6.12.1 |

Only Python 3.12, 3.13 and 3.14 satisfy them all. When no version fits every rule,
or fixing one package breaks another, you are in *dependency hell*.

This project stays out of trouble in three ways, all common practice:

- **Exact versions.** `requirements.txt` names one version of every package in a combination known to work together.
- **Checksums.** The long `sha256` codes are fingerprints. If a download differs
  from the one that was tested, setup stops.
- **Isolation.** The packages live in `vendor/voice-env`, a *virtual environment*,
  so they can't clash with other programs on your computer.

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

Reload and say "load up [My Name]" out loud. The file name is the sequence name. Crop the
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
