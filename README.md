# Celery Man

Ask the computer for dance sequences, in the spirit of the *Tim and Eric Awesome
Show, Great Job!* sketch. The dancers, music and artwork are original.
Everything runs on this machine; no speech or video leaves it. To install it, see
[Setup](#setup).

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
- For setup: python3-venv, git, cmake, g++, curl and an internet connection.
  After that it works offline.

## Setup

On Debian or Ubuntu, install the tools that setup needs:

    sudo apt update
    sudo apt install git python3-venv cmake g++ curl

On other distributions, use your own package manager; package names may differ.

Download the program, then install its voice, speech recognition and window.
This is needed only once, and can take a while:

    git clone https://github.com/ericodle/celeryman.git
    cd celeryman
    ./setup.sh

Start it:

    ./celeryman

`--port` and `--no-window` are optional. To start it from any folder by typing
`celeryman`, run this once from inside the project folder:

    mkdir -p ~/.local/bin
    ln -s "$PWD/celeryman" ~/.local/bin/celeryman

If the command is not found, log out and back in.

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
