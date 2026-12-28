// The beat clock and an original synthesized loop. Each dancer adds a part.

export const clock = {
  bpm: 116, frozen: false, base: 0, since: performance.now(),
  beat(now = performance.now()) {
    return this.frozen ? this.base : this.base + ((now - this.since) / 60000) * this.bpm;
  },
  change(fn) { this.base = this.beat(); this.since = performance.now(); fn(this); },
};

const LEAD = [0, null, 7, 7, null, 5, 3, null, 0, null, 3, 5, null, 3, null, -2];
const CHORDS = [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -4, 0, 3], [-2, 2, 5, 8]];
const hz = (n) => 220 * 2 ** (n / 12);

export class Music {
  constructor() { this.on = true; this.parts = 0; this.next = 0; }

  // Browsers only allow sound after a click or key press.
  unlock() {
    if (this.ctx) return void this.ctx.resume();
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = 0.32;
    const squash = c.createDynamicsCompressor();
    this.out.connect(squash).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    setInterval(() => this.schedule(), 25);
  }

  duck(on) {
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.1 : 0.32, this.ctx.currentTime, 0.06);
  }

  tone(t, freq, length, type, gain, slide) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + length);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + length);
  }

  hiss(t, length, freq, gain) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
    s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + length);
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
    const s = n % 16, bar = Math.floor(n / 16), chord = CHORDS[bar % 4];
    if (s % 4 === 0) this.tone(t, 150, 0.22, 'sine', 0.9, 42);
    if (s % 8 === 4) this.hiss(t, 0.16, 1500, 0.4);
    if (s % 2 === 0) this.hiss(t, s % 4 === 2 ? 0.09 : 0.03, 8000, 0.14);
    if ([0, 3, 6, 8, 11, 14].includes(s)) this.tone(t, hz(chord[0] - 24 + (s === 14 ? 12 : 0)), 0.2, 'sawtooth', 0.32);
    if (this.parts >= 2 && [2, 5, 10, 13].includes(s)) for (const k of chord) this.tone(t, hz(k), 0.16, 'square', 0.07);
    if (this.parts >= 3 || bar % 8 >= 4) {
      const k = LEAD[(s + (bar % 2) * 4) % 16];
      if (k !== null) this.tone(t, hz(k + 12), 0.2, 'triangle', 0.26);
    }
  }
}
