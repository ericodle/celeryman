// The beat clock and an original synthesized loop. Each dancer adds a part.

export const clock = {
  bpm: 117, frozen: false, base: 0, since: performance.now(),
  beat(now = performance.now()) {
    return this.frozen ? this.base : this.base + ((now - this.since) / 60000) * this.bpm;
  },
  change(fn) { this.base = this.beat(); this.since = performance.now(); fn(this); },
};

// An original one-chord funk vamp in D minor: a climbing bass riff, a backbeat
// and short chord stabs. Keys are sixteenths; values are semitones above D.
const RIFF = [
  { 0: 0, 3: 0, 4: 3, 7: 5, 10: 5, 11: 3, 14: -2 },
  { 0: 0, 3: 0, 4: 3, 7: 5, 10: 7, 12: 5, 14: 3 },
];
const CHORD = [3, 7, 10, 14];
const ANSWER = { 34: 14, 36: 12, 39: 7, 42: 10, 54: 5, 57: 7, 60: 3 }; // over four bars
const hz = (n) => 146.83 * 2 ** (n / 12);
const LOUD = 0.5;

export class Music {
  constructor() { this.on = true; this.parts = 0; this.next = 0; }

  // Browsers only allow sound after a click or key press.
  unlock() {
    if (this.ctx) return void this.ctx.resume();
    this.build(new AudioContext());
    setInterval(() => this.schedule(), 25);
  }

  build(c) {
    this.ctx = c;
    this.out = c.createGain();
    this.out.gain.value = LOUD;
    this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
    // Echoes get darker each time around
    this.echo = c.createDelay(2);
    const dark = c.createBiquadFilter(), again = c.createGain();
    dark.type = 'lowpass'; dark.frequency.value = 1500; again.gain.value = 0.45;
    this.echo.connect(dark).connect(again).connect(this.echo);
    dark.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  duck(on) {
    if (this.ctx) this.out.gain.setTargetAtTime(on ? LOUD * 0.3 : LOUD, this.ctx.currentTime, 0.06);
  }

  tone(t, freq, length, { type = 'sine', gain, slide, cutoff, attack = 0.004, detune = 0, echo = 0, pluck }) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    let last = o;
    if (cutoff) {
      last = c.createBiquadFilter(); last.type = 'lowpass'; last.Q.value = pluck ? 5 : 2;
      last.frequency.setValueAtTime(cutoff, t);
      if (pluck) last.frequency.exponentialRampToValueAtTime(pluck, t + length * 0.7);
      o.connect(last);
    }
    last.connect(g).connect(this.out);
    if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e).connect(this.echo); }
    o.start(t); o.stop(t + length);
  }

  hiss(t, length, freq, gain, type = 'highpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.2); s.stop(t + length);
  }

  // One pass of the printer's head
  printerPass(seconds) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 7; i++) if (Math.random() < 0.8) this.hiss(t + (i / 9) * seconds, 0.02, 2600, 0.35, 'bandpass');
    this.tone(t + seconds * 0.82, 95, 0.05, { type: 'square', gain: 0.1, cutoff: 700 });
  }

  schedule() {
    const beat = clock.beat();
    if (!this.on || !this.parts || clock.frozen || document.hidden) return void (this.next = 0);
    const ahead = beat + (0.12 * clock.bpm) / 60;
    if (!this.next || this.next < beat * 4 - 2 || this.next > ahead * 4 + 2) this.next = Math.ceil(beat * 4);
    for (; this.next <= ahead * 4; this.next++) {
      const t = this.ctx.currentTime + Math.max(0, ((this.next / 4 - beat) * 60) / clock.bpm);
      this.step(this.next, t);
    }
  }

  step(n, t) {
    const s = n % 16, bar = Math.floor(n / 16), beat = 60 / clock.bpm, fill = bar % 8 === 7;
    if (s === 0) this.echo.delayTime.setTargetAtTime(Math.min(1.9, beat * 0.75), t, 0.02);

    // Drums
    if ([0, 7, 10].includes(s) || (fill && s === 13)) this.tone(t, 140, 0.22, { gain: s ? 0.42 : 0.55, slide: 50 });
    if (s === 4 || s === 12 || (fill && s === 15)) {
      this.hiss(t, 0.15, 1900, 0.75, 'bandpass'); this.hiss(t, 0.1, 5000, 0.16);
      this.tone(t, 210, 0.1, { gain: 0.2, slide: 150 });
    }
    if (s % 2 === 0) this.hiss(t, s % 8 === 6 ? 0.13 : 0.04, 7500, s % 4 === 2 ? 0.26 : 0.15);

    // Bass: a round note underneath, a snappy filtered one on top
    const note = RIFF[bar % 4 === 3 ? 1 : 0][s];
    if (note !== undefined) {
      const length = beat * (s === 0 || s === 7 ? 0.62 : 0.4);
      this.tone(t, hz(note - 12), length, { type: 'triangle', gain: 0.36 });
      this.tone(t, hz(note - 12), length, { type: 'sawtooth', gain: 0.42, cutoff: 1900, pluck: 260 });
    }

    if (this.parts >= 2 && (s === 6 || (s === 13 && bar % 2))) for (const k of CHORD) {
      this.tone(t, hz(k + 12), 0.17, { type: 'sawtooth', gain: 0.075, cutoff: 3200, pluck: 700, echo: 0.25 });
    }
    if (this.parts >= 3 || bar % 16 >= 8) {
      const k = ANSWER[n % 64];
      if (k !== undefined) this.tone(t, hz(k + 12), 0.24, { type: 'square', gain: 0.11, cutoff: 2600, pluck: 900, echo: 0.4 });
    }
  }
}
